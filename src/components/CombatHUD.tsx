import { momentGuide } from '../../shared/ultimateMoments';
import { PlayerTag, TeamChat } from './TeamChat';
import { createPortal } from 'react-dom';
import { skillGuide, ultimateGuide } from '../game/skillGuide';
import './passive-meter.css';
import './trait-meter.css';
import { supportPulse, supportPulseGuide } from '../../shared/supportKits';
import { followGuide, followKindIcon, followUpFor, followUpForSlot } from '../../shared/followUps';
import { HERO_TRAITS, skillBand, kitMoveFor, kitMoveIcon, kitMoveLabel, traitGuide, traitIcon, type TraitView } from '../../shared/heroKits';
import { ultimateSpec, usesRageForSkills } from '../../shared/ultimateTargeting';
import { dropGuide, dropStyles, dropReach } from '../../shared/ultimateDrops';
import {signatures, signatureGuide,routeText} from '../../shared/heroSignatures';
import { chargeHint, passives, passiveGuide, type PassiveView } from '../../shared/ultimatePassives';
import { stepGuide, stepName } from '../../shared/ultimateSteps';
import { ChainCover, ChainPrompt, StepCover, StepPrompt } from './StepCover';
import type { FighterId } from '../../shared/economyCatalog';
import { comboSteps } from '../game/GameSettings';
import { SkillIcon, SkillPicture, heroGlyphs, heroTint, skillGlyph } from './SkillIcon';
import { shopSkillArt, skillArt, specialArt, warmSkillArt } from '../game/skillArt';
import { TouchHud, useTouchScreen, type TouchControls, type TouchExtra } from './TouchHud';
import { readSkill, type SkillState } from './skillState';
import { RiftScore } from './RiftScore';
import { QuickGear } from './RiftBuilds';
import { PowerBar, PowerLegend, RenownMeter, TierEdgeMeter, powerOf } from './TierEdge';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { REACTIVE_BUSH_BY_ID, REACTIVE_BUSH_CONFIGS } from '../../shared/bushConfig';
import { formatCcLabel } from '../../shared/crowdControl';
import {
  Anchor,
  ArrowLeftRight,
  ArrowUp,
  BarChart3,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Crown,
  Film,
  Flag,
  MapPin,
  Pause,
  RotateCcw,
  Settings,
  Shield,
  ShoppingBag,
  Swords,
  Upload,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { CoinMark } from './CurrencyVisuals';
import {
  MOBA_ITEM_MAP,
  MOBA_MAP_CONFIG,
  MOBA_MAP_THEMES,
  MOBA_SUMMONER_SPELLS,
  MOBA_SUMMONER_SPELL_MAP,
  MOBA_PARALYSIS_LEVEL,
  MOBA_JUNGLE_MAX_STACKS,
  MOBA_JUNGLE_STACK_BONUS,
  MOBA_WALL_SPECS,
  type MobaMapThemeId,
} from '../../shared/combatConstants';
import { FIGHTER_CATALOG } from '../../shared/economyCatalog';
import { SHIPS_CATALOG, isValidShipId, type ShipCatalogEntry } from '../../shared/shipsCatalog';
import {
  COMBO_TECHNIQUE_CATALOG,
  getCustomSkillById,
  type CustomSkillSpec,
} from '../../shared/customSkillsCatalog';
import type {
  MobaEventNetPayload,
  MobaHeroNetState,
  MobaPingType,
  MobaSummonerSpellId,
  MobaSurrenderVoteState,
} from '../../shared/protocol';
import { ASSETS, resolveSpecAssetPath } from '../game/assetsManifest';
import {
  STAGE_ORDER,
  STAGE_SUBTITLES,
  getActiveFormSkills,
  withSkillScrolls,
} from '../game/combatRules';
import { getCharacterSpec, getCharactersData } from '../game/specsLoader';
import { fillKeys, formatKeyCode, useGameSettings } from '../game/GameSettings';
import { useMobaMusicToggle } from '../game/MobaAudio';
import { MobaProgressionHud } from './MobaProgressionHud';
import { MOBA_PROGRESSION, getMobaEarlyUnlockStatus, getMobaUnlockedFormTier } from '../../shared/mobaRules';
import { MobaAnnouncer } from './MobaAnnouncer';
import { useI18n, type AppLanguage } from '../i18n';
import {
  getLocalizedFightText,
  getLocalizedFighterName,
  getLocalizedFormName,
  getLocalizedModeLabel,
  getLocalizedShipName,
  getLocalizedShipRoleBadge,
  getLocalizedSkillName,
  getCallName,
  getShortFighterName,
  getShortMoveNames,
} from '../i18n/catalogLocalization';
import { liveOpsClient } from '../network/LiveOpsClient';
import { CharacterPortrait, getCharacterPortraitSrc } from './FighterEmblem';
import { MobaItemArtSvg } from './MobaItemArtwork';
import { ObservationHakiQTE } from './ObservationHakiQTE';
import { TacticalRoundShopModal } from './TacticalItemShopOverlay';
import { TeamVoiceChatWidget } from './TeamVoiceChatWidget';
import { UltimateSakugaCinema } from './UltimateSakugaCinema';
import { UnionBar, unionShown } from './UnionBar';
import { UnionSakuga } from './UnionSakuga';
import { NavalBarrageCinema } from './NavalBarrageCinema';
import { InMatchCombatGuide } from './InMatchCombatGuide';
import { getServerIpOnboardingState, hasSeenMapCombatGuide, type CombatGuideKind } from '../utils/onboardingProgress';
import type { ShipCombatStatusPill } from '../game/Fighter';
import type {
  ActiveNavalBarrageBanner,
  FlagshipHudState,
  HudSnapshotWithShip,
} from '../game/GameEngine';
import type {
  CharacterId,
  ConditionalSkillId,
  FighterHudState,
  HudSnapshot,
  MobaRiftHudSnapshot,
  SkillSlot,
  StageId,
  TacticalBattlefieldHudState,
  TrainingDummyMode,
  WeatherId,
} from '../game/types';

export type TrainingPresetId =
  | 'max_rage'
  | 'awaken_35'
  | 'desperation_15'
  | 'combo_20'
  | 'area_change'
  | 'observation_test';

const DEFAULT_OBJECTIVE_BUFF_SHORT: Record<'A' | 'B' | 'C', { vi: string; en: string }> = {
  A: { vi: '+Nộ', en: '+Rage' },
  B: { vi: '+ST', en: '+DMG' },
  C: { vi: '+Phá Nhà', en: '+Siege' },
};

function formatCompactSiege(val: number): string {
  const n = Math.max(0, Math.round(val));
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

function formatMatchClockMMSS(rawSeconds: number): string {
  const safeSec = Math.max(0, Math.floor(Number.isFinite(rawSeconds) ? rawSeconds : 0));
  const mins = Math.floor(safeSec / 60);
  const secs = safeSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface MobaLiveStatsHud {
  p1Kills: number;
  p1Deaths: number;
  p1Assists: number;
  p2Kills: number;
  p2Deaths: number;
  p2Assists: number;
  p1Streak: number;
  p1TowersDestroyed: number;
  p2TowersDestroyed: number;
}

interface MobaMonsterHudExt {
  id: string;
  kind: 'king_kong' | 'sea_dragon' | 'red_buff' | 'blue_buff' | 'small_camp';
  name: string;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnSec: number;
  evolved15Min?: boolean;
}

interface MobaHeroActorHudExt {
  slotKey: string;
  team: 1 | 2;
  characterId: CharacterId;
  name: string;
  level: number;
  x: number;
  z: number;
  yaw: number;
  hpRatio: number;
  alive: boolean;
  respawnSec: number;
  isPlayer: boolean;
  inBush: boolean;
  laneLabel?: string;
}

interface MobaHealthRelicHudExt {
  id: string;
  x: number;
  z: number;
  available: boolean;
}

interface MobaActiveBuffHudExt {
  id: string;
  label: string;
  remainingSec: number;
  colorHex: string;
}

type TacticalBattlefieldHudExt = TacticalBattlefieldHudState & {
  mobaStats?: MobaLiveStatsHud;
  p1RespawnSec?: number;
  p2RespawnSec?: number;
  mobaMonsters?: MobaMonsterHudExt[];
  mobaHeroActors?: MobaHeroActorHudExt[];
  mobaHealthRelics?: MobaHealthRelicHudExt[];
  p1ActiveBuffs?: MobaActiveBuffHudExt[];
  kingKongEvolved15Min?: boolean;
  cameraPeekActive?: boolean;
  cameraPeekTarget?: { x: number; z: number } | null;
};

type HudSnapshotExt = HudSnapshot & {
  unlimitedTime?: boolean;
  tacticalBattlefield?: TacticalBattlefieldHudExt | null;
  mobaRift?: MobaRiftHudSnapshot | null;
};

/** On an upright phone the bars, the map and the items fill the top: big words and the Haki clash stand between the
 *  fighters' feet and the first row of buttons. */
const UNDER_THE_FIGHTERS: React.CSSProperties = { top: 'auto', bottom: 262 };

// ============================================================================
// GRAND LINE RIFT 5V5 MOBA DEDICATED HUD COMPONENTS
// ============================================================================

const MOBA_HALF_SIZE = MOBA_MAP_CONFIG.halfSize; // 120

const MOBA_HUD_THEME_VISUALS: Record<
  MobaMapThemeId,
  {
    icon: string;
    hairline: string;
    borderTint: string;
    glowShadow: string;
    vignetteBg: string;
  }
> = {
  grandline_classic: {
    icon: '⚓',
    hairline: 'from-sky-400 via-amber-300 to-cyan-400',
    borderTint: 'rgba(56, 189, 248, 0.58)',
    glowShadow: '0 0 24px rgba(56, 189, 248, 0.24)',
    vignetteBg: 'radial-gradient(ellipse at center, transparent 62%, rgba(14, 116, 144, 0.22) 100%)',
  },
  wano_onigashima: {
    icon: '👹',
    hairline: 'from-rose-500 via-amber-400 to-pink-400',
    borderTint: 'rgba(249, 115, 22, 0.62)',
    glowShadow: '0 0 24px rgba(244, 63, 94, 0.26)',
    vignetteBg: 'radial-gradient(ellipse at center, transparent 62%, rgba(153, 27, 27, 0.24) 100%)',
  },
  marineford_bay: {
    icon: '❄️',
    hairline: 'from-sky-300 via-white to-blue-500',
    borderTint: 'rgba(96, 165, 250, 0.65)',
    glowShadow: '0 0 24px rgba(56, 189, 248, 0.28)',
    vignetteBg: 'radial-gradient(ellipse at center, transparent 62%, rgba(30, 64, 175, 0.22) 100%)',
  },
  dressrosa_colosseum: {
    icon: '🌻',
    hairline: 'from-amber-300 via-yellow-200 to-rose-500',
    borderTint: 'rgba(250, 204, 21, 0.65)',
    glowShadow: '0 0 24px rgba(245, 158, 11, 0.25)',
    vignetteBg: 'radial-gradient(ellipse at center, transparent 62%, rgba(180, 83, 9, 0.22) 100%)',
  },
  egghead_future: {
    icon: '⚛️',
    hairline: 'from-cyan-300 via-fuchsia-400 to-violet-500',
    borderTint: 'rgba(34, 211, 238, 0.68)',
    glowShadow: '0 0 26px rgba(232, 121, 249, 0.28)',
    vignetteBg: 'radial-gradient(ellipse at center, transparent 62%, rgba(14, 116, 144, 0.24) 100%)',
  },
  elbaf_yggdrasil: {
    icon: '🌳',
    hairline: 'from-emerald-400 via-amber-300 to-lime-400',
    borderTint: 'rgba(74, 222, 128, 0.65)',
    glowShadow: '0 0 24px rgba(34, 197, 94, 0.24)',
    vignetteBg: 'radial-gradient(ellipse at center, transparent 62%, rgba(6, 95, 70, 0.24) 100%)',
  },
};

/** The spell with its look at this level: Smite becomes Paralysis at level 4. */
function summonerLook(id: MobaSummonerSpellId, level: number) {
  const spell = MOBA_SUMMONER_SPELL_MAP[id] ?? MOBA_SUMMONER_SPELLS[0];
  return id === 'smite' && level >= MOBA_PARALYSIS_LEVEL
    ? { ...spell, nameVi: 'Tê Liệt', nameEn: 'Paralysis', accentHex: '#c084fc' }
    : spell;
}

function SummonerPicker({
  equipped, isEn, className, onPick, onClose,
}: {
  equipped: MobaSummonerSpellId;
  isEn: boolean;
  className: string;
  onPick?: (id: MobaSummonerSpellId) => void;
  onClose: () => void;
}) {
  return (
    <div
      data-testid="moba-summoner-picker"
      className={`${className} pointer-events-auto w-[310px] rounded-2xl border border-amber-400/75 bg-[#060c1a]/98 p-2.5 shadow-[0_18px_48px_rgba(0,0,0,0.95)] z-50`}
    >
      <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-1.5">
        <span className="font-impact text-xs font-black uppercase tracking-wider text-amber-300">
          {isEn ? 'Select Summoner Spell' : 'Chọn Phép Bổ Trợ'}
        </span>
        <button
          type="button"
          tabIndex={-1}
          aria-label={isEn ? 'Close' : 'Đóng'}
          onClick={(e) => {
            e.currentTarget.blur();
            onClose();
          }}
          className="rounded px-2 py-1 text-[11px] font-black text-slate-300 hover:bg-slate-800 cursor-pointer"
        >
          ✕
        </button>
      </div>
      <div className="grid grid-cols-1 gap-1.5 max-h-[min(300px,60vh)] overflow-y-auto">
        {MOBA_SUMMONER_SPELLS.map((sp) => (
          <button
            key={sp.id}
            type="button"
            tabIndex={-1}
            data-testid={`moba-summoner-option-${sp.id}`}
            onClick={(e) => {
              e.currentTarget.blur();
              onPick?.(sp.id);
              onClose();
            }}
            className={`flex items-center gap-2 rounded-xl border p-1.5 text-left transition-colors cursor-pointer ${
              sp.id === equipped
                ? 'border-amber-300 bg-amber-500/15'
                : 'border-white/10 bg-[#0b1326]/90 hover:border-amber-400/60'
            }`}
          >
            <span
              className="inline-flex w-9 h-9 shrink-0 items-center justify-center rounded-lg border bg-slate-950/90"
              style={{ borderColor: `${sp.accentHex}99` }}
            >
              <MobaSummonerSpellSvg spellId={sp.id} className="w-7 h-7" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-black text-white">{isEn ? sp.nameEn : sp.nameVi}</span>
                <span className="font-mono-num text-[9.5px] font-bold text-slate-300 shrink-0">{sp.cooldownSec}s</span>
              </div>
              <p className="text-[9.5px] text-slate-300 leading-snug line-clamp-2">{isEn ? sp.descEn : sp.descVi}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function MobaSummonerSpellSvg({
  spellId,
  className = 'w-7 h-7',
}: {
  spellId: MobaSummonerSpellId;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    return (
      <img
        src={`/assets/spells/${spellId}.webp`}
        alt=""
        aria-hidden="true"
        draggable={false}
        decoding="async"
        onError={() => setImgFailed(true)}
        className={`${className} rounded-lg object-cover select-none`}
      />
    );
  }

  switch (spellId) {
    case 'flash':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="#facc15" fillOpacity="0.16" />
          <path
            d="M23 4L10 21h9l-2 15 13-17h-9l2-15z"
            fill="#fde047"
            stroke="#fef9c3"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M7 13l5-2M29 29l5-2" stroke="#fde047" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'heal':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="#22c55e" fillOpacity="0.18" />
          <path
            d="M16 7h8v9h9v8h-9v9h-8v-9H7v-8h9V7z"
            fill="#4ade80"
            stroke="#dcfce7"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="31" cy="9" r="2.2" fill="#bbf7d0" />
        </svg>
      );
    case 'sprint':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="#38bdf8" fillOpacity="0.18" />
          <path
            d="M6 15h14M4 21h12M8 27h11"
            stroke="#7dd3fc"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M20 11l11 9-11 9v-5.5L13 20l7-3.5V11z"
            fill="#38bdf8"
            stroke="#e0f2fe"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'execute':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="#ef4444" fillOpacity="0.2" />
          <circle cx="20" cy="20" r="11" fill="none" stroke="#fca5a5" strokeWidth="1.6" strokeDasharray="4 3" />
          <path
            d="M27 7l6 6-14 14-7 2 2-7L27 7z"
            fill="#ef4444"
            stroke="#fee2e2"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M10 10l20 20" stroke="#fecaca" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
        </svg>
      );
    case 'barrier':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="#22d3ee" fillOpacity="0.18" />
          <path
            d="M20 5l12 5v10c0 7.5-5.2 12.6-12 15-6.8-2.4-12-7.5-12-15V10l12-5z"
            fill="#06b6d4"
            fillOpacity="0.82"
            stroke="#cffafe"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M20 10v19M13 17h14" stroke="#ecfeff" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'smite':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="#f59e0b" fillOpacity="0.2" />
          <path
            d="M24 4L12 19h8l-3 17 13-18h-8l2-14z"
            fill="#f59e0b"
            stroke="#fef3c7"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M9 32c3-3 7-4 11-4s8 1 11 4"
            fill="none"
            stroke="#fbbf24"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

const MAJOR_ANNOUNCEMENT_KINDS = new Set<MobaEventNetPayload['kind']>([
  'hero_kill',
  'monster_slain',
  'boss_evolved',
  'kraken_vanguard_spawn',
  'tower_destroyed',
]);

function isMajorAnnouncementEvent(ev: MobaEventNetPayload, nowMs: number): boolean {
  if (!MAJOR_ANNOUNCEMENT_KINDS.has(ev.kind)) return false;
  if (ev.kind === 'monster_slain' && ev.detailKey !== 'sea_king' && ev.detailKey !== 'kraken') {
    return false;
  }
  if (typeof ev.createdAtMs === 'number' && ev.createdAtMs > 0 && nowMs - ev.createdAtMs > 4800) {
    return false;
  }
  return true;
}

function getHeroKillHeadline(ev: MobaEventNetPayload, isEn: boolean): string {
  if (ev.isFirstBlood) {
    return isEn ? '🩸 FIRST BLOOD!' : '🩸 CHIẾN CÔNG ĐẦU!';
  }
  if ((ev.multiKill ?? 0) >= 4) {
    return '👑 MEGA KILL!';
  }
  if (ev.multiKill === 3) {
    return '⚡ TRIPLE KILL!';
  }
  if (ev.multiKill === 2) {
    return '🔥 DOUBLE KILL!';
  }
  if (ev.isShutdown) {
    return isEn ? '💥 SHUTDOWN!' : '💥 CHẤM DỨT!';
  }
  return isEn ? '⚔️ ELIMINATED!' : '⚔️ HẠ GỤC!';
}

interface ComboRankMeta {
  label: string;
  badgeClass: string;
  numberClass: string;
}

function getComboRankMeta(comboCount: number, isEn: boolean): ComboRankMeta {
  if (comboCount >= 20) {
    return {
      label: isEn ? 'PIRATE KING!!' : 'VUA HẢI TẶC!!',
      badgeClass:
        'text-yellow-200 border-yellow-300 bg-yellow-950/75 shadow-[0_0_16px_rgba(253,224,71,0.45)]',
      numberClass: 'text-yellow-200',
    };
  }
  if (comboCount >= 15) {
    return {
      label: isEn ? 'YONKO!!' : 'TỨ HOÀNG!!',
      badgeClass:
        'text-fuchsia-300 border-fuchsia-400/80 bg-fuchsia-950/70 shadow-[0_0_14px_rgba(217,70,239,0.4)]',
      numberClass: 'text-fuchsia-300',
    };
  }
  if (comboCount >= 10) {
    return {
      label: isEn ? 'SUPER!!' : 'SIÊU PHẨM!!',
      badgeClass:
        'text-rose-300 border-rose-400/70 bg-rose-950/70 shadow-[0_0_12px_rgba(251,113,133,0.35)]',
      numberClass: 'text-rose-300',
    };
  }
  if (comboCount >= 5) {
    return {
      label: isEn ? 'GREAT!' : 'TUYỆT ĐỈNH!',
      badgeClass: 'text-orange-300 border-orange-400/60 bg-orange-950/65',
      numberClass: 'text-orange-300',
    };
  }
  return {
    label: isEn ? 'NICE!' : 'CHUẨN!',
    badgeClass: 'text-amber-300 border-amber-400/50 bg-[#0d1323]/80',
    numberClass: 'text-amber-300',
  };
}

/** Everything a roster row shows, at the precision it shows it. */
function rosterRowKey(h: MobaHeroNetState): string {
  return [
    h.fighterId, h.team, h.level, h.kills, h.deaths, h.assists,
    ...(h.alive
      ? [Math.round((h.hp / Math.max(1, h.maxHp)) * 100), Math.round(((h.rage ?? 0) / Math.max(1, h.maxRage ?? 300)) * 50), Math.floor(h.gold)]
      : ['ko', Math.ceil(h.respawnSec)]),
    h.items.join(','), h.buffs.map((b) => `${b.id}${Math.ceil(b.remainingSec)}`).join(','),
  ].join('|');
}

/** One hero in the 5v5 side list. The HUD refreshes 20 times a second; a row is only drawn again when what it shows changes. */
const RosterHeroRow = memo(function RosterHeroRow({ hero, isSelf, isAllyTeam, isEn, lang, onPeek, short = false }: {
  hero: MobaHeroNetState;
  /** One line less: hit points, items and gold side by side, for screens where ten long rows do not fit. */
  short?: boolean;
  isSelf: boolean;
  isAllyTeam: boolean;
  isEn: boolean;
  lang: Parameters<typeof getLocalizedFighterName>[1];
  onPeek: (uid: string) => void;
}) {
  const heroHpPct = Math.max(0, Math.min(100, (hero.hp / Math.max(1, hero.maxHp)) * 100));
  const localizedName = getLocalizedFighterName(hero.fighterId, lang);
  const isTeamBlue = hero.team === 1;
  const edge = !hero.alive ? 'border-slate-600 grayscale' : isSelf ? 'border-amber-300' : isTeamBlue ? 'border-cyan-400' : 'border-rose-400';
  const bars = (
    <div className="flex-1 flex flex-col gap-0.5 min-w-0">
      <div className="h-1.5 w-full rounded-full bg-slate-950 border border-slate-700/80 overflow-hidden">
        <div
          className={`h-full transition-[width] duration-100 ${
            !hero.alive ? 'bg-slate-600' : isTeamBlue ? 'bg-gradient-to-r from-emerald-500 to-cyan-300' : 'bg-gradient-to-r from-rose-600 to-orange-400'
          }`}
          style={{ width: `${hero.alive ? heroHpPct : 0}%` }}
        />
      </div>
      <div data-testid={`moba-roster-rage-${hero.uid}`} className="h-1 w-full rounded-full bg-slate-950 border border-amber-500/35 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-orange-400 transition-[width] duration-100"
          style={{ width: `${hero.alive ? Math.max(0, Math.min(100, ((hero.rage ?? 0) / Math.max(1, hero.maxRage ?? 300)) * 100)) : 0}%` }}
        />
      </div>
    </div>
  );
  const purse = hero.alive ? (
    <span className={`font-mono-num font-bold text-amber-300 shrink-0 text-right tabular-nums ${short ? 'text-[9.5px] min-w-[32px]' : 'text-[9px]'}`}>
      {Math.floor(hero.gold).toLocaleString('en-US')}G
    </span>
  ) : (
    <span
      data-testid={`moba-roster-respawn-${hero.uid}`}
      className="rounded bg-rose-950/90 border border-rose-400/70 px-1 font-mono-num text-[8.5px] font-black text-rose-200 shrink-0 tabular-nums"
    >
      {Math.max(1, Math.ceil(hero.respawnSec))}s
    </span>
  );
  const bag = (
    <div className={`flex items-center shrink-0 ${short ? 'gap-px' : 'gap-0.5'}`}>
      {Array.from({ length: 6 }, (_, idx) => {
        const itemId = hero.items[idx];
        const item = itemId ? MOBA_ITEM_MAP[itemId] : undefined;
        return (
          <span
            key={idx}
            title={item ? (isEn ? item.nameEn : item.nameVi) : isEn ? 'Empty' : 'Trống'}
            className={`inline-flex items-center justify-center rounded-[4px] border ${short ? 'w-[15px] h-[15px]' : 'w-[18px] h-[18px]'} ${
              item ? 'bg-[#0b1326]' : 'border-slate-800/90 bg-slate-950/75 text-slate-700'
            }`}
            style={item ? { borderColor: `${item.accentHex}99` } : undefined}
          >
            {itemId ? <MobaItemArtSvg itemId={itemId} className={short ? 'w-3.5 h-3.5' : 'w-4 h-4'} /> : <span className="text-[7px] font-black">·</span>}
          </span>
        );
      })}
    </div>
  );
  const blessings = hero.buffs.length > 0 && (
    <div className="flex items-center gap-0.5 shrink-0">
      {hero.buffs.map((bf) => (
        <span
          key={bf.id}
          title={`${bf.id} (${Math.ceil(bf.remainingSec)}s)`}
          className="rounded bg-purple-950/90 border border-purple-400/60 px-1 py-[0.5px] font-mono-num text-[8px] font-black text-purple-100"
        >
          {bf.id === 'red_buff' ? '🔥' : bf.id === 'blue_buff' ? '❄️' : bf.id === 'kraken_emperor' ? '👑' : '🐙'}
        </span>
      ))}
    </div>
  );

  return (
    <button
      type="button"
      tabIndex={-1}
      data-testid={`moba-roster-hero-${hero.uid}`}
      onClick={(e) => {
        e.currentTarget.blur();
        if (isSelf || isAllyTeam) onPeek(hero.uid);
      }}
      title={
        isSelf
          ? isEn
            ? 'Click to lock camera back onto your hero'
            : 'Bấm để đưa camera theo dõi lại tướng của bạn'
          : isAllyTeam
            ? isEn
              ? `Click to peek camera on ${localizedName}`
              : `Bấm để soi camera tới ${localizedName}`
            : localizedName
      }
      className={`w-full text-left rounded-lg border transition-colors ${short ? 'px-1.5 py-1' : 'px-2 py-1.5'} ${
        isAllyTeam ? 'cursor-pointer hover:brightness-110' : 'cursor-default'
      } ${
        isSelf
          ? 'border-amber-300/90 bg-amber-500/12 shadow-[0_0_10px_rgba(251,191,36,0.22)]'
          : isTeamBlue
            ? 'border-cyan-500/40 bg-[#081326]/95'
            : 'border-rose-500/40 bg-[#1e0913]/95'
      } ${!hero.alive ? 'opacity-75' : ''}`}
    >
      <div className={`flex items-center ${short ? 'gap-2.5' : 'gap-2'}`}>
        <div className="relative shrink-0">
          <CharacterPortrait
            id={hero.fighterId}
            alt={localizedName}
            className={`${short ? 'w-[30px] h-[30px]' : 'w-8 h-8'} rounded-lg border ${edge}`}
            imgClassName="w-full h-full object-cover object-[50%_15%]"
          />
          <span className="absolute -bottom-1 -right-1 rounded bg-[#050914] border border-amber-300/80 px-1 font-mono-num text-[8px] font-black text-amber-200 leading-tight">
            {short ? hero.level : `Lv.${hero.level}`}
          </span>
        </div>

        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1 min-w-0">
              <span className={`truncate font-black leading-tight [word-spacing:0.12em] ${short ? 'text-[11px]' : 'text-[10.5px]'} ${isSelf && short ? 'text-amber-200' : 'text-white'}`}>
                {short ? getCallName(hero.fighterId, lang) : getShortFighterName(hero.fighterId, lang)}
              </span>
              {isSelf && (
                <span className="rounded bg-amber-400 px-1 py-[0.5px] text-[7.5px] font-black text-stone-950 shrink-0">
                  {isEn ? 'YOU' : 'BẠN'}
                </span>
              )}
              {short && blessings}
            </div>
            <span className={`font-mono-num font-black text-slate-100 shrink-0 tabular-nums ${short ? 'text-[10.5px]' : 'text-[10px]'}`}>
              {hero.kills}/{hero.deaths}/{hero.assists}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {bars}
            {short && bag}
            {purse}
          </div>
        </div>
      </div>

      {!short && (
        <div className="mt-1 flex items-center justify-between gap-1">
          {bag}
          {blessings}
        </div>
      )}
    </button>
  );
}, (a, b) =>
  a.short === b.short && a.isSelf === b.isSelf && a.isAllyTeam === b.isAllyTeam && a.isEn === b.isEn && a.lang === b.lang && a.onPeek === b.onPeek
  && a.hero.uid === b.hero.uid && rosterRowKey(a.hero) === rosterRowKey(b.hero));

/** Follows `value`, but at most once every `ms`: for panels that need not move at the full HUD rate. */
function useStepped<T>(value: T, ms: number): T {
  const held = useRef({ value, at: 0 });
  const now = performance.now();
  if (now - held.current.at >= ms) held.current = { value, at: now };
  return held.current.value;
}

const toSvg = (v: number): number => Math.max(0, Math.min(240, v + MOBA_HALF_SIZE));

const MobaRiftMinimapPanel = memo(function MobaRiftMinimapPanel({
  buy, shop,
  mobaRift,
  localUid,
  isEn,
  scale = 1,
  shopBeside = false,
  touch = false,
  topRow = 0,
  onMobaMinimapPeek,
  onMobaPing,
}: {
  /** Low screens: the shop button sits next to the map, or the hero panel would cover it. */
  shopBeside?: boolean;
  /** No key hints: there is no keyboard. */
  touch?: boolean;
  /** Height kept free above the panel. */
  topRow?: number;
  mobaRift: MobaRiftHudSnapshot;
  buy?: (id: string) => void;
  shop?: () => void;
  localUid: string;
  isEn: boolean;
  scale?: number;
  onMobaMinimapPeek?: (target: { x: number; z: number } | null) => void;
  onMobaPing?: (pingType: MobaPingType, x: number, z: number) => void;
}) {
  const localHero = mobaRift.heroes.find((h) => h.uid === localUid) ?? null;
  const [expanded, setExpanded] = useState(false);
  const [peekCoord, setPeekCoord] = useState<{ x: number; z: number } | null>(null);
  const mapRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const lastPingTargetRef = useRef<{ x: number; z: number } | null>(null);

  const activeMapTheme = useMemo(
    () => MOBA_MAP_THEMES.find((t) => t.id === mobaRift.mapTheme) ?? MOBA_MAP_THEMES[0],
    [mobaRift.mapTheme]
  );

  const clientToMobaCoords = useCallback((clientX: number, clientY: number): { x: number; z: number } | null => {
    const el = mapRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const x = Math.round((nx * 2 - 1) * MOBA_HALF_SIZE * 10) / 10;
    const z = Math.round((ny * 2 - 1) * MOBA_HALF_SIZE * 10) / 10;
    return { x, z };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const coords = clientToMobaCoords(e.clientX, e.clientY);
    if (!coords) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    lastPingTargetRef.current = coords;
    setPeekCoord(coords);
    onMobaMinimapPeek?.(coords);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const coords = clientToMobaCoords(e.clientX, e.clientY);
    if (!coords) return;
    lastPingTargetRef.current = coords;
    setPeekCoord(coords);
    onMobaMinimapPeek?.(coords);
  };

  const handlePointerRelease = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setPeekCoord(null);
    onMobaMinimapPeek?.(null);
  };

  const triggerPing = (pingType: MobaPingType) => {
    const target = lastPingTargetRef.current ?? {
      x: localHero?.x ?? 0,
      z: localHero?.z ?? 0,
    };
    onMobaPing?.(pingType, target.x, target.z);
  };

  const localTeam = mobaRift.localTeam;
  const fountain = localTeam === 1 ? MOBA_MAP_CONFIG.bases.blue.fountain : MOBA_MAP_CONFIG.bases.red.fountain;

  const visibleHeroes = mobaRift.heroes.filter(
    (h) =>
      h.alive &&
      (h.team === localTeam || h.visibleToViewer !== false) &&
      Math.abs(h.x) <= MOBA_HALF_SIZE + 12 &&
      Math.abs(h.z) <= MOBA_HALF_SIZE + 12
  );

  const mapSizeCls = expanded
    ? 'w-[248px] h-[248px] sm:w-[272px] sm:h-[272px]'
    : 'w-[198px] h-[198px] sm:w-[220px] sm:h-[220px]';

  // These layers hardly ever change, so their elements are kept between refreshes.
  const bushId = localHero?.bushId;
  const terrainLayer = useMemo(() => (
    <>
      <g data-testid="moba-rift-bushes">
        {REACTIVE_BUSH_CONFIGS.map((bush) => bush.shape.kind === 'polygon' && (
          <polygon
            key={bush.id}
            points={bush.shape.points.map(([x, z]) => `${toSvg(x)},${toSvg(z)}`).join(' ')}
            fill="#116450"
            fillOpacity="0.68"
            stroke={bushId === bush.id ? '#bcffe4' : '#52b496'}
            strokeWidth={bushId === bush.id ? 1.25 : 0.65}
          />
        ))}
      </g>
      <g data-testid="moba-rift-walls">
        {MOBA_WALL_SPECS.map((w) => {
          const wx = toSvg(w.x);
          const wz = toSvg(w.z);
          const ww = w.halfW * 2;
          const wh = Math.max(2.6, w.halfD * 2);
          const deg = (-w.rotY * 180) / Math.PI;
          return (
            <rect
              key={`mm-wall-${w.id}`}
              x={wx - ww / 2}
              y={wz - wh / 2}
              width={ww}
              height={wh}
              rx="1.1"
              transform={`rotate(${deg} ${wx} ${wz})`}
              fill="rgba(15, 23, 42, 0.88)"
              stroke="rgba(203, 213, 225, 0.78)"
              strokeWidth="0.85"
            />
          );
        })}
      </g>
    </>
  ), [bushId]);
  const towerKey = mobaRift.towers.map((t) => `${t.id}${t.alive ? (t.targetKind === 'hero' ? 2 : 1) : 0}`).join();
  const towerLayer = useMemo(() => (
      <g data-testid="moba-rift-towers">
        {mobaRift.towers.map((t) => {
          const tx = toSvg(t.x);
          const ty = toSvg(t.z);
          const isBlue = t.team === 1;
          const isNexus = t.tier === 'nexus';
          if (!t.alive) {
            return (
              <g key={`twr-${t.id}`} opacity="0.55">
                <line x1={tx - 3} y1={ty - 3} x2={tx + 3} y2={ty + 3} stroke="#64748b" strokeWidth="1.4" />
                <line x1={tx + 3} y1={ty - 3} x2={tx - 3} y2={ty + 3} stroke="#64748b" strokeWidth="1.4" />
              </g>
            );
          }
          return (
            <g key={`twr-${t.id}`}>
              {t.targetKind === 'hero' && (
                <circle
                  cx={tx}
                  cy={ty}
                  r={isNexus ? 13 : 9}
                  fill="none"
                  stroke="#fde047"
                  strokeWidth="1.6"
                  className="animate-pulse"
                />
              )}
              {isNexus ? (
                <polygon
                  points={buildHexPoints(tx, ty, 9.5)}
                  fill={isBlue ? '#0284c7' : '#e11d48'}
                  stroke={isBlue ? '#bae6fd' : '#fecdd3'}
                  strokeWidth="1.8"
                />
              ) : (
                <rect
                  x={tx - 4.8}
                  y={ty - 4.8}
                  width="9.6"
                  height="9.6"
                  rx="2"
                  fill={isBlue ? '#38bdf8' : '#fb7185'}
                  stroke={isBlue ? '#082f49' : '#4c0519'}
                  strokeWidth="1.3"
                />
              )}
            </g>
          );
        })}
      </g>
  ), [towerKey]);
  const monsterKey = mobaRift.monsters.map((m) => `${m.id}${m.st ?? 1}${m.gone ? 'x' : ''}${m.alive ? `${Math.round(m.x)},${Math.round(m.z)}` : -Math.ceil(m.respawnSec)}`).join(';');
  const monsterLayer = useMemo(() => (
      <g data-testid="moba-rift-monsters">
        {mobaRift.monsters.map((m) => {
          const mx = toSvg(m.x);
          const my = toSvg(m.z);
          // the dragon left the river when the last kraken came
          if (m.gone) return null;
          if (m.kind === 'sea_king') {
            const storm = m.st === 2;
            return (
              <g key={`mon-${m.id}`}>
                <circle
                  cx={mx}
                  cy={my}
                  r="9.5"
                  fill={m.alive ? (storm ? '#1c2a6c' : '#064e3b') : '#09191b'}
                  stroke={m.alive ? (storm ? '#8ab4ff' : '#2dd4bf') : '#115e59'}
                  strokeWidth="1.6"
                />
                {m.alive ? (
                  <text x={mx} y={my + 3.2} textAnchor="middle" fontSize="9.5">
                    🐉
                  </text>
                ) : (
                  <text
                    x={mx}
                    y={my + 3}
                    textAnchor="middle"
                    fill="#99f6e4"
                    fontSize="7"
                    fontWeight="900"
                    fontFamily="monospace"
                  >
                    {Math.max(1, Math.ceil(m.respawnSec))}
                  </text>
                )}
              </g>
            );
          }
          if (m.kind === 'kraken') {
            const last = m.st === 3;
            return (
              <g key={`mon-${m.id}`}>
                <circle
                  cx={mx}
                  cy={my}
                  r={last ? 13 : 10.5}
                  fill={m.alive ? (last ? '#5a0d12' : m.st === 2 ? '#033b3d' : '#3b0764') : '#140a24'}
                  stroke={m.alive ? (last ? '#ffb52e' : m.st === 2 ? '#2dffd0' : '#e879f9') : last ? '#a86a1e' : '#6b21a8'}
                  strokeWidth={last ? 2.6 : 1.8}
                />
                {m.alive ? (
                  <text x={mx} y={my + 3.5} textAnchor="middle" fontSize="10.5">
                    🐙
                  </text>
                ) : (
                  <text
                    x={mx}
                    y={my + 3}
                    textAnchor="middle"
                    fill="#f5d0fe"
                    fontSize="7"
                    fontWeight="900"
                    fontFamily="monospace"
                  >
                    {Math.max(1, Math.ceil(m.respawnSec))}
                  </text>
                )}
              </g>
            );
          }
          if (m.kind === 'red_buff' || m.kind === 'blue_buff') {
            const isRed = m.kind === 'red_buff';
            return (
              <g key={`mon-${m.id}`} opacity={m.alive ? 1 : 0.45}>
                <polygon
                  points={`${mx},${my - 5.5} ${mx + 5.5},${my} ${mx},${my + 5.5} ${mx - 5.5},${my}`}
                  fill={isRed ? '#ea580c' : '#0284c7'}
                  stroke={isRed ? '#fed7aa' : '#bae6fd'}
                  strokeWidth="1.2"
                />
              </g>
            );
          }
          if (!m.alive) return null;
          return (
            <circle
              key={`mon-${m.id}`}
              cx={mx}
              cy={my}
              r="3.4"
              fill="#facc15"
              stroke="#422006"
              strokeWidth="0.9"
            />
          );
        })}
      </g>
  ), [monsterKey]);

  const pingButtons: Array<{
    type: MobaPingType;
    labelVi: string;
    labelEn: string;
    icon: string;
    cls: string;
  }> = [
    {
      type: 'attack',
      labelVi: 'Tấn Công',
      labelEn: 'Attack',
      icon: '⚔️',
      cls: 'border-rose-400/75 bg-rose-950/90 text-rose-100 hover:bg-rose-600 hover:text-white',
    },
    {
      type: 'retreat',
      labelVi: 'Rút Lui',
      labelEn: 'Retreat',
      icon: '🛡️',
      cls: 'border-cyan-400/75 bg-cyan-950/90 text-cyan-100 hover:bg-cyan-500 hover:text-stone-950',
    },
    {
      type: 'gather',
      labelVi: 'Tập Hợp',
      labelEn: 'Gather',
      icon: '🚩',
      cls: 'border-emerald-400/75 bg-emerald-950/90 text-emerald-100 hover:bg-emerald-500 hover:text-stone-950',
    },
    {
      type: 'danger',
      labelVi: 'Cẩn Thận',
      labelEn: 'Danger',
      icon: '⚠️',
      cls: 'border-amber-400/75 bg-amber-950/90 text-amber-100 hover:bg-amber-400 hover:text-stone-950',
    },
  ];

  return (
    <div
      data-testid="moba-rift-minimap-panel"
      style={{ transform: `scale(${scale})`, transformOrigin: 'top left', marginTop: topRow }}
      className="fixed top-2.5 left-2.5 z-30 flex flex-col gap-1.5 pointer-events-none select-none"
    >
      {/* Square Grand Line Rift Minimap */}
      <div
        ref={mapRef}
        data-testid="moba-rift-minimap-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerRelease}
        onPointerCancel={handlePointerRelease}
        title={
          isEn
            ? 'Grand Line Rift · Click or drag to peek camera, release to return'
            : 'Grand Line Rift · Bấm hoặc kéo để soi bản đồ 3D, thả ra để về tướng'
        }
        className={`relative ${mapSizeCls} rounded-xl overflow-hidden border-2 pointer-events-auto cursor-crosshair touch-none transition-[width,height] duration-150 ${
          peekCoord
            ? 'border-cyan-300 shadow-[0_0_22px_rgba(34,211,238,0.6)]'
            : 'shadow-[0_10px_28px_rgba(0,0,0,0.9)]'
        } bg-[#060b16]`}
        style={
          peekCoord
            ? undefined
            : localHero?.alive && localHero.inBush
              ? localHero.revealedInBush
                ? { borderColor: '#ffb774', boxShadow: '0 0 16px #ffb77499' }
                : { borderColor: '#5ff0b4', boxShadow: `0 0 ${localHero.ambushEdgeReady ? 22 : 10}px #5ff0b4aa` }
              : { borderColor: `${activeMapTheme.accentHex}cc` }
        }
      >
        {/* Theme-Matched Tactical Map Backdrop */}
        <img
          src={activeMapTheme.previewImage}
          alt={isEn ? activeMapTheme.nameEn : activeMapTheme.nameVi}
          draggable={false}
          className="absolute inset-0 w-full h-full object-cover brightness-[0.65] contrast-110 pointer-events-none"
        />
        <div className="absolute inset-0 bg-[#050a14]/35 pointer-events-none" />

        {/* Crisp Vector Tactical Layer (Fog of War, Towers, Camps/Sea King/Kraken, Minions, Pings) */}
        <svg
          viewBox="0 0 240 240"
          className="relative z-10 block w-full h-full pointer-events-none"
          aria-label="Grand Line Rift Minimap"
        >
          <defs>
            <mask id="mobaRiftFogMask">
              <rect x="0" y="0" width="240" height="240" fill="white" />
              <circle
                cx={toSvg(fountain.x)}
                cy={toSvg(fountain.z)}
                r={MOBA_MAP_CONFIG.visionRadii.fountain}
                fill="black"
              />
              {mobaRift.towers
                .filter((t) => t.team === localTeam && t.alive)
                .map((t) => (
                  <circle
                    key={`fog-twr-${t.id}`}
                    cx={toSvg(t.x)}
                    cy={toSvg(t.z)}
                    r={MOBA_MAP_CONFIG.visionRadii.tower}
                    fill="black"
                  />
                ))}
              {mobaRift.minions
                .filter((m) => m.team === localTeam)
                .map((m) => (
                  <circle
                    key={`fog-min-${m.id}`}
                    cx={toSvg(m.x)}
                    cy={toSvg(m.z)}
                    r={MOBA_MAP_CONFIG.visionRadii.minion}
                    fill="black"
                  />
                ))}
              {mobaRift.heroes
                .filter((h) => h.team === localTeam && h.alive)
                .map((h) => (
                  <circle
                    key={`fog-hero-${h.uid}`}
                    cx={toSvg(h.x)}
                    cy={toSvg(h.z)}
                    r={h.inBush && h.ambushEdgeReady ? MOBA_MAP_CONFIG.visionRadii.lurk : MOBA_MAP_CONFIG.visionRadii.hero}
                    fill="black"
                  />
                ))}
            </mask>
          </defs>

          {/* Tactical Bushes & Jumpable Cliff Walls */}
          {terrainLayer}

          {/* Fog of War Overlay */}
          <rect
            data-testid="moba-rift-fog-overlay"
            x="0"
            y="0"
            width="240"
            height="240"
            fill="rgba(4, 8, 18, 0.56)"
            mask="url(#mobaRiftFogMask)"
          />

          {/* Jungle Camps, Sea King & Kraken */}
          {monsterLayer}

          {/* Towers */}
          {towerLayer}

          {/* Minions */}
          <g data-testid="moba-rift-minions">
            {mobaRift.minions.map((m) => {
              const mx = toSvg(m.x);
              const my = toSvg(m.z);
              const isBoss = m.kind === 'cannon' || m.kind === 'super' || m.kind === 'mini_kraken';
              return (
                <circle
                  key={`min-${m.id}`}
                  cx={mx}
                  cy={my}
                  r={isBoss ? 3 : 2}
                  fill={m.team === 1 ? '#67e8f9' : '#fda4af'}
                  stroke="#050811"
                  strokeWidth="0.6"
                />
              );
            })}
          </g>

          {/* Active Tactical Pings */}
          <g data-testid="moba-rift-pings">
            {mobaRift.pings.map((p) => {
              const px = toSvg(p.x);
              const py = toSvg(p.z);
              const color =
                p.pingType === 'attack'
                  ? '#f43f5e'
                  : p.pingType === 'retreat'
                    ? '#38bdf8'
                    : p.pingType === 'gather'
                      ? '#34d399'
                      : '#facc15';
              const glyph =
                p.pingType === 'attack'
                  ? '⚔'
                  : p.pingType === 'retreat'
                    ? '🛡'
                    : p.pingType === 'gather'
                      ? '⚑'
                      : '⚠';
              return (
                <g key={p.id}>
                  <circle
                    cx={px}
                    cy={py}
                    r="11"
                    fill={`${color}33`}
                    stroke={color}
                    strokeWidth="2"
                    className="animate-ping"
                  />
                  <circle cx={px} cy={py} r="7" fill="#070c18" stroke={color} strokeWidth="1.6" />
                  <text x={px} y={py + 3} textAnchor="middle" fill={color} fontSize="8.5" fontWeight="900">
                    {glyph}
                  </text>
                </g>
              );
            })}
          </g>

          {/* Peek Box */}
          {peekCoord && (
            <rect
              x={Math.max(2, Math.min(198, toSvg(peekCoord.x) - 20))}
              y={Math.max(2, Math.min(208, toSvg(peekCoord.z) - 15))}
              width="40"
              height="30"
              rx="2"
              fill="rgba(255,255,255,0.12)"
              stroke="#67e8f9"
              strokeWidth="1.8"
            />
          )}
        </svg>

        {/* Visible Hero Portrait Tokens */}
        <div className="absolute inset-0 z-20 pointer-events-none">
          {mobaRift.lostEnemies?.map(mark => {
            const remaining = mark.untilSec - mobaRift.elapsedSec;
            if (remaining <= 0) return null;
            return (
              <svg key={mark.uid} viewBox="0 0 24 24" width={expanded ? 24 : 18} height={expanded ? 24 : 18}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${toSvg(mark.x) / 2.4}%`, top: `${toSvg(mark.z) / 2.4}%`, opacity: Math.min(1, remaining) }}>
                <title>{isEn ? 'Last sighting' : 'Vị trí thấy địch lần cuối'}</title>
                <circle cx="12" cy="12" r="10" fill="#251808" stroke="#795536" />
                <circle cx="12" cy="12" r="10" fill="none" stroke="#ffcf72" strokeWidth="2"
                  pathLength="4" strokeDasharray={`${remaining} 4`} transform="rotate(-90 12 12)" />
                <text x="12" y="17" fill="#ffe3a2" textAnchor="middle" fontSize="15" fontWeight="900">?</text>
              </svg>
            );
          })}
          {visibleHeroes.map((h) => {
            const leftPct = (toSvg(h.x) / 240) * 100;
            const topPct = (toSvg(h.z) / 240) * 100;
            const isSelf = h.uid === mobaRift.localUid;
            const isAlly = h.team === localTeam;
            const sizePx = expanded ? (isSelf ? 26 : 22) : isSelf ? 22 : 18;
            return (
              <div
                key={`moba-hero-dot-${h.uid}`}
                style={{
                  left: `${leftPct.toFixed(1)}%`,
                  top: `${topPct.toFixed(1)}%`,
                  width: `${sizePx}px`,
                  height: `${sizePx}px`,
                  zIndex: isSelf ? 25 : isAlly ? 22 : 20,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full overflow-hidden border-2 bg-[#060c18] ${
                  isSelf
                    ? 'border-amber-300 ring-1 ring-white shadow-[0_0_8px_#fde047]'
                    : isAlly
                      ? 'border-emerald-400 shadow-[0_0_6px_#34d399]'
                      : 'border-rose-500 shadow-[0_0_6px_#f43f5e]'
                }`}
              >
                <img
                  src={getCharacterPortraitSrc(h.fighterId)}
                  alt={h.username}
                  draggable={false}
                  className="w-full h-full object-cover object-[50%_15%]"
                />
              </div>
            );
          })}
        </div>

        {/* Active Map Theme Badge: on the small map it would lie on the top lane's towers */}
        <div
          data-testid="moba-minimap-theme-badge"
          className={`absolute top-1 left-1.5 z-30 pointer-events-none ${expanded ? 'flex' : 'hidden'} items-center gap-1 rounded-md bg-[#060c18]/92 border px-1.5 py-[2px] text-[8.5px] font-black uppercase tracking-wider text-white shadow`}
          style={{ borderColor: `${activeMapTheme.accentHex}99` }}
        >
          <span
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: activeMapTheme.accentHex }}
          />
          <span style={{ color: activeMapTheme.accentHex }}>
            {isEn ? activeMapTheme.badgeEn : activeMapTheme.badgeVi}
          </span>
        </div>

        {/* Expand/Collapse Toggle */}
        <button
          type="button"
          tabIndex={-1}
          data-testid="moba-rift-minimap-expand"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            setExpanded((prev) => !prev);
          }}
          aria-label={expanded ? (isEn ? 'Collapse Minimap' : 'Thu nhỏ bản đồ') : isEn ? 'Expand Minimap' : 'Phóng to bản đồ'}
          className="absolute top-1 right-1 z-30 w-5 h-5 rounded bg-[#060c18]/90 border border-amber-400/70 text-amber-200 hover:bg-amber-400 hover:text-stone-950 text-[10px] font-black flex items-center justify-center cursor-pointer"
        >
          {expanded ? '⤡' : '⤢'}
        </button>
      </div>

      {/* 4 Ping Buttons directly below Minimap (2x2 Zero-Truncation Grid) */}
      <div
        data-testid="moba-rift-ping-bar"
        className="pointer-events-auto grid grid-cols-2 gap-1.5 w-[198px] sm:w-[220px]"
      >
        {pingButtons.map((btn) => (
          <button
            key={btn.type}
            type="button"
            tabIndex={-1}
            data-testid={`moba-ping-btn-${btn.type}`}
            onClick={(e) => {
              e.currentTarget.blur();
              triggerPing(btn.type);
            }}
            className={`flex items-center justify-center gap-1 rounded-md border px-2 py-1 text-[10px] font-black leading-none transition-colors cursor-pointer whitespace-nowrap ${btn.cls}`}
            title={isEn ? btn.labelEn : btn.labelVi}
          >
            <span>{btn.icon}</span>
            <span>{isEn ? btn.labelEn : btn.labelVi}</span>
          </button>
        ))}
      </div>
      {localHero && !expanded && (
        <div
          data-testid="moba-left-shop-row"
          className={`pointer-events-none flex items-center gap-1.5 ${shopBeside ? 'absolute left-full ml-2 w-max' : ''}`}
          style={shopBeside ? { top: Math.round(82 / scale) } : undefined}
        >
          {/* Compact Left-Side Grand Line Pirate Shop Trigger (inspired by AoV left Shop+Gold card, elevated in One Piece gold-obsidian style) */}
          <button
            type="button"
            tabIndex={-1}
            data-testid="moba-left-shop-trigger"
            onClick={(e) => {
              e.currentTarget.blur();
              shop?.();
            }}
            title={isEn ? 'Open 5v5 Armory Shop [P]' : 'Mở Kho Trang Bị 5vs5 [P]'}
            className={`group pointer-events-auto relative flex h-[62px] w-[62px] sm:h-[66px] sm:w-[66px] shrink-0 flex-col items-center justify-center overflow-hidden rounded-xl border-2 transition-all hover:scale-[1.04] active:scale-95 cursor-pointer ${
              mobaRift.inBase || Boolean((mobaRift as { allowRemoteShop?: boolean }).allowRemoteShop)
                ? 'border-amber-300/95 bg-gradient-to-b from-[#172844]/92 via-[#091529]/95 to-[#060d1c]/98 shadow-[0_0_20px_rgba(251,191,36,0.42),inset_0_1px_0_rgba(254,240,138,0.45)]'
                : 'border-amber-400/60 bg-gradient-to-b from-[#0d1c33]/88 via-[#071122]/92 to-[#040a16]/95 shadow-[0_6px_18px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(253,230,138,0.25)] hover:border-amber-300'
            }`}
          >
            {/* Subtle Grand Line Compass Diamond Glow Watermark */}
            <svg
              viewBox="0 0 64 64"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-30 transition-opacity group-hover:opacity-50"
            >
              <defs>
                <radialGradient id="gldShopOrb" cx="50%" cy="46%" r="50%">
                  <stop offset="0%" stopColor="#fde047" stopOpacity="0.6" />
                  <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                </radialGradient>
              </defs>
              <circle cx="32" cy="30" r="26" fill="url(#gldShopOrb)" />
              <polygon
                points="32,6 42,26 58,32 42,38 32,58 22,38 6,32 22,26"
                fill="#fbbf24"
                fillOpacity="0.22"
              />
            </svg>
            {/* Ornate Antique Gold Corner Brackets */}
            <span aria-hidden="true" className="pointer-events-none absolute left-1 top-1 h-2 w-2 border-l border-t border-amber-200/75" />
            <span aria-hidden="true" className="pointer-events-none absolute right-1 top-1 h-2 w-2 border-r border-t border-amber-200/75" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-1 left-1 h-2 w-2 border-b border-l border-amber-200/75" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-1 right-1 h-2 w-2 border-b border-r border-amber-200/75" />
            {/* Hotkey [P] micro tag + In-Base green status dot */}
            {!touch && <span className="absolute left-1.5 top-1 font-mono-num text-[7.5px] font-black leading-none text-amber-200/85">
              [P]
            </span>}
            {(mobaRift.inBase || Boolean((mobaRift as { allowRemoteShop?: boolean }).allowRemoteShop)) && (
              <span
                aria-hidden="true"
                className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]"
              />
            )}
            {/* Glowing Golden Pirate Shopping Cart */}
            <svg
              viewBox="0 0 36 32"
              aria-hidden="true"
              className="relative z-10 h-6 w-6 sm:h-[26px] sm:w-[26px] drop-shadow-[0_2px_6px_rgba(250,204,21,0.65)] transition-transform group-hover:scale-110"
            >
              <defs>
                <linearGradient id="gldCartMetal" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fef9c3" />
                  <stop offset="50%" stopColor="#facc15" />
                  <stop offset="100%" stopColor="#d97706" />
                </linearGradient>
              </defs>
              <path
                d="M3 5h5l3.6 15.2a1.4 1.4 0 0 0 1.4 1.1h14.4a1.4 1.4 0 0 0 1.4-1l2.7-10.3H9.5"
                fill="none"
                stroke="url(#gldCartMetal)"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M11 10.5h19.2l-1.9 7.8H12.8z"
                fill="url(#gldCartMetal)"
                fillOpacity="0.28"
              />
              <circle cx="14.2" cy="26.5" r="2.6" fill="url(#gldCartMetal)" />
              <circle cx="25.8" cy="26.5" r="2.6" fill="url(#gldCartMetal)" />
            </svg>
            {/* Live Gold Counter */}
            <span
              data-testid="moba-left-shop-gold"
              className="relative z-10 mt-0.5 font-mono-num text-[12.5px] sm:text-[13px] font-black leading-none tracking-tight text-amber-100 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
            >
              {Math.max(0, Math.floor(localHero.gold))}
            </span>
          </button>

          <QuickGear
            key={localHero.fighterId}
            hero={localHero.fighterId}
            items={localHero.items}
            gold={localHero.gold}
            en={isEn}
            buy={buy}
            shop={shop}
            compact
          />
        </div>
      )}
    </div>
  );
});

const MobaRiftScoreboardOverlay = memo(function MobaRiftScoreboardOverlay({
  mobaRift,
  isEn,
  lang,
  touch,
  short,
  onClose,
  onSurrenderVote,
}: {
  mobaRift: MobaRiftHudSnapshot;
  isEn: boolean;
  lang: AppLanguage;
  /** Laptop heights: flatter rows, so that all five of a team show without scrolling. */
  short: boolean;
  /** No key hints: there is no keyboard. */
  touch: boolean;
  onClose: () => void;
  onSurrenderVote?: (vote: 'yes' | 'no') => void;
}) {
  const activeMapTheme =
    MOBA_MAP_THEMES.find((t) => t.id === mobaRift.mapTheme) ?? MOBA_MAP_THEMES[0];
  const blueHeroes = mobaRift.heroes.filter((h) => h.team === 1);
  const redHeroes = mobaRift.heroes.filter((h) => h.team === 2);
  const blueTowersAlive = mobaRift.towers.filter((t) => t.team === 1 && t.alive).length;
  const redTowersAlive = mobaRift.towers.filter((t) => t.team === 2 && t.alive).length;
  const sumTeamStats = (list: MobaHeroNetState[]) => {
    let totalGold = 0;
    let unspentGold = 0;
    let cs = 0;
    let heroDmg = 0;
    let towerDmg = 0;
    for (const h of list) {
      const itemsCost = h.items.reduce((acc, id) => acc + (MOBA_ITEM_MAP[id]?.cost ?? 0), 0);
      totalGold += Math.round((h.gold || 0) + itemsCost);
      unspentGold += Math.round(h.gold || 0);
      cs += Math.round(h.cs || 0);
      heroDmg += Math.round(h.heroDamage || 0);
      towerDmg += Math.round(h.towerDamage || 0);
    }
    return { totalGold, unspentGold, cs, heroDmg, towerDmg };
  };
  const topPower = Math.max(...mobaRift.heroes.map((h) => powerOf(h).total), 1);
  const blueTotals = sumTeamStats(blueHeroes);
  const redTotals = sumTeamStats(redHeroes);
  const totalCombinedGold = Math.max(1, blueTotals.totalGold + redTotals.totalGold);
  const blueGoldPct = Math.max(12, Math.min(88, (blueTotals.totalGold / totalCombinedGold) * 100));
  const goldDiff = blueTotals.totalGold - redTotals.totalGold;
  const surrenderUnlockSec = MOBA_MAP_CONFIG.economy.surrenderUnlockSec; // 480s
  const surrenderUnlocked = mobaRift.elapsedSec >= surrenderUnlockSec;
  const remainingUnlockSec = Math.max(0, Math.ceil(surrenderUnlockSec - mobaRift.elapsedSec));
  const sv: MobaSurrenderVoteState | null =
    mobaRift.surrender && mobaRift.surrender.team === mobaRift.localTeam
      ? mobaRift.surrender
      : null;
  const hasVotedYes = Boolean(sv?.yesUids.includes(mobaRift.localUid));
  const hasVotedNo = Boolean(sv?.noUids.includes(mobaRift.localUid));

  const renderHeroRow = (hero: MobaHeroNetState) => {
    const isLocal = hero.uid === mobaRift.localUid;
    const isBlue = hero.team === 1;
    const heroTitle = getShortFighterName(hero.fighterId, lang);

    return (
      <div
        key={hero.uid}
        data-testid={`moba-scoreboard-row-${hero.uid}`}
        className={`flex flex-col rounded-xl border px-2.5 ${short ? 'gap-0.5 py-1' : 'gap-1.5 py-2'} ${
          isLocal
            ? 'border-amber-300/90 bg-amber-500/10'
            : isBlue
              ? 'border-cyan-500/35 bg-[#081529]/90'
              : 'border-rose-500/35 bg-[#220a14]/90'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="relative shrink-0">
              <CharacterPortrait
                id={hero.fighterId}
                alt={hero.username}
                className={`${short ? 'w-8 h-8' : 'w-9 h-9'} rounded-lg border border-slate-700`}
                imgClassName="w-full h-full object-cover object-[50%_15%]"
              />
              <span className="absolute -bottom-1 -right-1 rounded-full bg-[#060c18] border border-amber-300 px-1 font-mono-num text-[9px] font-black text-amber-200 leading-tight">
                {hero.level}
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1">
                <PlayerTag name={hero.username} className="text-xs font-black text-white leading-tight" />
                {isLocal && (
                  <span className="rounded bg-amber-400 px-1 text-[8px] font-black text-stone-950 shrink-0">
                    {isEn ? 'YOU' : 'BẠN'}
                  </span>
                )}
              </div>
              <div className="text-[10px] font-semibold text-slate-300 leading-tight">{heroTitle}</div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 text-right font-mono-num text-[11px] font-extrabold tabular-nums">
            <span className="text-white">
              {hero.kills}/{hero.deaths}/{hero.assists}
            </span>
            <span className="text-emerald-200">{hero.cs} CS</span>
            <span className="text-amber-300">{Math.floor(hero.gold).toLocaleString('en-US')}G</span>
            <span
              className={`rounded px-1.5 py-0.5 text-[9px] font-black ${
                hero.alive
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                  : 'bg-rose-500/25 text-rose-200 border border-rose-400/60'
              }`}
            >
              {hero.alive
                ? isEn
                  ? 'Alive'
                  : 'Sống'
                : `${Math.max(1, Math.ceil(hero.respawnSec))}s`}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          {/* 6 Item Artwork Slots */}
          <div className="flex items-center gap-1">
            {Array.from({ length: 6 }, (_, idx) => {
              const itemId = hero.items[idx];
              const item = itemId ? MOBA_ITEM_MAP[itemId] : undefined;
              return (
                <span
                  key={idx}
                  title={item ? (isEn ? item.nameEn : item.nameVi) : isEn ? 'Empty Slot' : 'Ô trống'}
                  className={`inline-flex ${short ? 'h-[21px] w-[21px]' : 'h-6 w-6'} items-center justify-center rounded-md border ${
                    item
                      ? 'bg-[#0b1326] shadow-sm'
                      : 'border-slate-800 bg-slate-950/75 text-slate-700'
                  }`}
                  style={item ? { borderColor: `${item.accentHex}aa` } : undefined}
                >
                  {itemId ? (
                    <MobaItemArtSvg itemId={itemId} className="w-5 h-5" />
                  ) : (
                    <span className="text-[9px] font-black">·</span>
                  )}
                </span>
              );
            })}
          </div>

          <PowerBar hero={hero} top={topPower} en={isEn} />

          <div className="flex shrink-0 items-center gap-2 font-mono-num text-[9.5px] font-bold">
            <span className="text-rose-200" title={isEn ? 'Hero Damage' : 'Sát thương lên tướng'}>
              ⚔️ {Math.round(hero.heroDamage).toLocaleString('en-US')}
            </span>
            <span className="text-orange-200" title={isEn ? 'Tower Damage' : 'Sát thương lên trụ'}>
              🏰 {Math.round(hero.towerDamage).toLocaleString('en-US')}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      data-testid="moba-rift-scoreboard"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Grand Line Rift Scoreboard' : 'Bảng Điểm Grand Line Rift'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#030611]/86 p-3 pointer-events-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[1040px] max-h-[96vh] flex flex-col overflow-hidden rounded-2xl border-2 border-amber-400/70 bg-[#070d1d]/96 shadow-[0_24px_64px_rgba(0,0,0,0.9)]"
      >
        <div className={`flex items-center justify-between gap-3 border-b border-white/10 bg-[#0b1328] px-4 ${short ? 'py-1.5' : 'py-2.5'}`}>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-display text-base font-black uppercase tracking-wider text-amber-300">
              {isEn ? activeMapTheme.nameEn : activeMapTheme.nameVi} · {formatMatchClockMMSS(mobaRift.elapsedSec)}
            </span>
            <span className="rounded-full border border-white/15 bg-slate-900 px-3 py-0.5 font-mono-num text-xs font-black">
              <span className="text-cyan-300">{mobaRift.team1Kills}</span>
              <span className="mx-1.5 text-slate-400">VS</span>
              <span className="text-rose-400">{mobaRift.team2Kills}</span>
            </span>
          </div>
          <button
            type="button"
            tabIndex={-1}
            onClick={onClose}
            className="rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1 text-xs font-bold text-slate-200 hover:border-amber-300 cursor-pointer"
          >
            {isEn ? 'Close' : 'Đóng'}{touch ? '' : ' [Tab / Esc]'}
          </button>
        </div>

        {/* 2-Team Total Gold & Match Stats Comparison Banner */}
        <div
          data-testid="moba-scoreboard-team-totals"
          className={`border-b border-white/10 bg-[#091122] px-4 flex flex-col ${short ? 'gap-1 py-1.5' : 'gap-2 py-2.5'}`}
        >
          <div className="grid grid-cols-3 items-center gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-cyan-200">
              <span className="inline-flex items-center gap-1 font-mono-num text-sm font-black text-amber-300">
                <Coins className="w-4 h-4 text-amber-300" />
                {blueTotals.totalGold.toLocaleString('en-US')}G
              </span>
              <span className="text-[10.5px] font-mono-num text-cyan-200/90">
                🏰 {blueTowersAlive} · {blueTotals.cs} CS · ⚔️ {blueTotals.heroDmg.toLocaleString('en-US')}
              </span>
            </div>

            <div className="text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-[#060b16] px-3 py-0.5 font-mono-num text-[11px] font-black">
                <span className="text-slate-300">{isEn ? 'GOLD DIFF' : 'CHÊNH VÀNG'}:</span>
                <span
                  className={
                    goldDiff > 0
                      ? 'text-cyan-300'
                      : goldDiff < 0
                        ? 'text-rose-300'
                        : 'text-amber-200'
                  }
                >
                  {goldDiff === 0
                    ? isEn
                      ? 'EVEN'
                      : 'CÂN BẰNG'
                    : goldDiff > 0
                      ? `${isEn ? 'Blue' : 'Xanh'} +${goldDiff.toLocaleString('en-US')}G`
                      : `${isEn ? 'Red' : 'Đỏ'} +${Math.abs(goldDiff).toLocaleString('en-US')}G`}
                </span>
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 text-rose-200">
              <span className="text-[10.5px] font-mono-num text-rose-200/90">
                ⚔️ {redTotals.heroDmg.toLocaleString('en-US')} · {redTotals.cs} CS · 🏰 {redTowersAlive}
              </span>
              <span className="inline-flex items-center gap-1 font-mono-num text-sm font-black text-amber-300">
                <Coins className="w-4 h-4 text-amber-300" />
                {redTotals.totalGold.toLocaleString('en-US')}G
              </span>
            </div>
          </div>

          <div className="h-2 w-full rounded-full bg-rose-950/90 border border-white/10 overflow-hidden flex">
            <div
              className="h-full bg-gradient-to-r from-cyan-500 to-sky-300 transition-[width] duration-200"
              style={{ width: `${blueGoldPct}%` }}
            />
            <div className="h-full flex-1 bg-gradient-to-r from-rose-400 to-red-600" />
          </div>
        </div>

        <div className={`grid grid-cols-1 lg:grid-cols-2 gap-3 overflow-y-auto ${short ? 'px-3 py-2' : 'p-3.5'}`}>
          <div className={`flex flex-col ${short ? 'gap-1.5' : 'gap-2'}`}>
            <div className="text-xs font-impact uppercase tracking-wider text-cyan-300">
              ⚓ {isEn ? `BLUE TEAM (${blueHeroes.length} PLAYERS)` : `ĐỘI XANH (${blueHeroes.length} THÀNH VIÊN)`}
            </div>
            {blueHeroes.map(renderHeroRow)}
          </div>
          <div className={`flex flex-col ${short ? 'gap-1.5' : 'gap-2'}`}>
            <div className="text-xs font-impact uppercase tracking-wider text-rose-300">
              🏴‍☠️ {isEn ? `RED TEAM (${redHeroes.length} PLAYERS)` : `ĐỘI ĐỎ (${redHeroes.length} THÀNH VIÊN)`}
            </div>
            {redHeroes.map(renderHeroRow)}
          </div>
        </div>

        {/* Surrender Vote Footer */}
        <div className={`flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#060a15] px-4 ${short ? 'py-1.5' : 'py-2.5'}`}>
          {sv?.active ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-black text-amber-300">
                🏳️{' '}
                {isEn
                  ? `Surrender Vote (${sv.yesUids.length} / ${sv.requiredVotes}) · ${Math.ceil(sv.secondsRemaining)}s`
                  : `Bỏ Phiếu Đầu Hàng (${sv.yesUids.length} / ${sv.requiredVotes}) · ${Math.ceil(sv.secondsRemaining)}s`}
              </span>
              <button
                type="button"
                tabIndex={-1}
                data-testid="moba-surrender-yes-btn"
                disabled={hasVotedYes}
                onClick={() => onSurrenderVote?.('yes')}
                className="rounded-lg border border-emerald-400 bg-emerald-600/80 px-3 py-1 text-xs font-black text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
              >
                {isEn ? 'Yes' : 'Đồng ý'}
              </button>
              <button
                type="button"
                tabIndex={-1}
                data-testid="moba-surrender-no-btn"
                disabled={hasVotedNo}
                onClick={() => onSurrenderVote?.('no')}
                className="rounded-lg border border-rose-400 bg-rose-600/80 px-3 py-1 text-xs font-black text-white hover:bg-rose-500 disabled:opacity-50 cursor-pointer"
              >
                {isEn ? 'No' : 'Từ chối'}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                tabIndex={-1}
                data-testid="moba-surrender-start-btn"
                disabled={!surrenderUnlocked}
                onClick={() => onSurrenderVote?.('yes')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-black transition-colors ${
                  surrenderUnlocked
                    ? 'border-rose-400/80 bg-rose-950/80 text-rose-200 hover:bg-rose-600 hover:text-white cursor-pointer'
                    : 'border-slate-700 bg-slate-900/75 text-slate-500 cursor-not-allowed'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                <span>
                  {surrenderUnlocked
                    ? isEn
                      ? 'Start surrender vote'
                      : 'Bỏ phiếu đầu hàng'
                    : isEn
                      ? `Surrender unlocks at 08:00 (${formatMatchClockMMSS(remainingUnlockSec)})`
                      : `Đầu hàng mở lúc 08:00 (còn ${formatMatchClockMMSS(remainingUnlockSec)})`}
                </span>
              </button>
            </div>
          )}

          <PowerLegend en={isEn} />
        </div>
      </div>
    </div>
  );
});

const StrongholdCrestSvg = memo(function StrongholdCrestSvg({
  tone,
}: {
  tone: 'ally' | 'enemy';
}) {
  const stroke = tone === 'ally' ? '#67e8f9' : '#fda4af';
  const fill = tone === 'ally' ? '#083344' : '#4c0519';
  const core = tone === 'ally' ? '#fbbf24' : '#fb7185';
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 20 20"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M3 4h3v2.5h2.5V4h3v2.5H14V4h3v5.5L15.5 11v6h-11v-6L3 9.5V4z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect x="8.5" y="12" width="3" height="5" rx="1" fill={core} />
    </svg>
  );
});

function buildHexPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return pts.join(' ');
}

const TacticalStrongholdTopBar = memo(function TacticalStrongholdTopBar({
  tactical,
  isEn,
  room,
}: {
  tactical: TacticalBattlefieldHudExt;
  isEn: boolean;
  /** Free width between the hero panels in px; Infinity = the phone layout sets the width. */
  room: number;
}) {
  const mobaTowers = tactical.mobaTowers ?? [];
  const isMoba = mobaTowers.length > 0;

  const t1Max = Math.max(1, tactical.team1Base.maxHp);
  const t2Max = Math.max(1, tactical.team2Base.maxHp);
  const t1Hp = Math.max(0, Math.round(tactical.team1Base.hp));
  const t2Hp = Math.max(0, Math.round(tactical.team2Base.hp));
  const t1Pct = Math.max(0, Math.min(100, (t1Hp / t1Max) * 100));
  const t2Pct = Math.max(0, Math.min(100, (t2Hp / t2Max) * 100));

  const team1IsMarine = tactical.team1Faction === 'marine';
  const team2IsMarine =
    tactical.team2Faction !== undefined ? tactical.team2Faction === 'marine' : !team1IsMarine;

  const t1Towers = isMoba ? mobaTowers.filter((t) => t.team === 1) : [];
  const t2Towers = isMoba ? mobaTowers.filter((t) => t.team === 2) : [];
  const t1AliveTowers = t1Towers.filter((t) => t.alive).length;
  const t2AliveTowers = t2Towers.filter((t) => t.alive).length;
  const minionKills = Math.max(0, Math.round(tactical.p1MinionKills ?? 0));
  const nextWaveSec = Math.max(0, Math.ceil(tactical.nextWaveCountdownSec ?? 0));

  const mobaStats = tactical.mobaStats;
  const p1Kills = Math.max(0, Math.round(mobaStats?.p1Kills ?? 0));
  const p1Deaths = Math.max(0, Math.round(mobaStats?.p1Deaths ?? 0));
  const p1Assists = Math.max(0, Math.round(mobaStats?.p1Assists ?? 0));
  const p2Kills = Math.max(0, Math.round(mobaStats?.p2Kills ?? 0));
  const p1Streak = Math.max(0, Math.round(mobaStats?.p1Streak ?? 0));
  const p1TowersDestroyed = Math.max(
    0,
    Math.round(
      mobaStats?.p1TowersDestroyed ??
        (isMoba ? Math.max(0, t2Towers.length - t2AliveTowers) : 0)
    )
  );
  const showMobaScoreboard = isMoba || Boolean(mobaStats);
  const p2RespawnSec = Math.max(0, tactical.p2RespawnSec ?? 0);
  const mobaMonsters = tactical.mobaMonsters ?? [];
  const kingKongMonster = mobaMonsters.find((m) => m.kind === 'king_kong');
  const seaDragonMonster = mobaMonsters.find((m) => m.kind === 'sea_dragon');
  const kingKongEvolved = Boolean(tactical.kingKongEvolved15Min || kingKongMonster?.evolved15Min);

  const ringRadius = 11.5;
  const ringCircumference = 2 * Math.PI * ringRadius;

  const containerBorder =
    tactical.dominationTeam === 1
      ? 'border-cyan-300/85 shadow-[0_6px_24px_rgba(34,211,238,0.28)]'
      : tactical.dominationTeam === 2
        ? 'border-rose-400/85 shadow-[0_6px_24px_rgba(244,63,94,0.28)]'
        : isMoba
          ? 'border-cyan-400/60 shadow-[0_8px_24px_rgba(0,0,0,0.82)]'
          : 'border-amber-400/50 shadow-[0_8px_24px_rgba(0,0,0,0.75)]';

  const t1FactionBadgeClass = team1IsMarine
    ? 'border-cyan-300/85 bg-[#08243b] text-cyan-200'
    : 'border-amber-400/85 bg-[#3a0d18] text-amber-200';
  const t2FactionBadgeClass = team2IsMarine
    ? 'border-cyan-300/85 bg-[#08243b] text-cyan-200'
    : 'border-amber-400/85 bg-[#3a0d18] text-amber-200';

  return (
    <div
      data-testid="tactical-stronghold-topbar"
      className={`tt-bar fixed top-[128px] left-1/2 -translate-x-1/2 z-20 w-[95vw] ${
        isMoba ? 'max-w-[760px]' : 'max-w-[700px]'
      } ${room < (isMoba ? 760 : 700) ? 'tt-narrow' : ''} ${room < 372 ? 'tt-tight' : ''} pointer-events-none flex flex-col items-center`}
      style={Number.isFinite(room) ? { width: Math.max(280, Math.floor(room)) } : undefined}
    >
      <div
        className={`tt-box w-full rounded-xl bg-[#060c18]/96 border px-2.5 py-1.5 ${containerBorder}`}
      >
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3">
          {/* LEFT: PHE TA (ALLY STRONGHOLD / NEXUS) */}
          <div className="min-w-0 flex flex-col gap-1">
            <div className="tt-side flex items-center justify-between gap-1 text-[10px] font-bold leading-none">
              <div className="flex items-center gap-1 min-w-0">
                {isMoba ? (
                  <span
                    data-testid="moba-team1-faction-badge"
                    className={`inline-flex items-center gap-0.5 rounded border px-1.5 py-[2px] text-[9px] font-black uppercase tracking-wider whitespace-nowrap ${t1FactionBadgeClass}`}
                  >
                    {team1IsMarine
                      ? isEn
                        ? '⚓ MARINES'
                        : '⚓ HẢI QUÂN'
                      : isEn
                        ? '🏴‍☠️ PIRATES'
                        : '🏴‍☠️ HẢI TẶC'}
                  </span>
                ) : (
                  <>
                    <StrongholdCrestSvg tone="ally" />
                    <span className="font-impact tracking-wider uppercase text-cyan-200 whitespace-nowrap">
                      {isEn ? 'ALLY BASE' : 'NHÀ TA'}
                    </span>
                  </>
                )}
                {isMoba && (
                  <span
                    data-testid="moba-team1-towers-count"
                    className="inline-flex items-center gap-0.5 rounded border border-cyan-400/50 bg-[#081a2c] px-1.5 py-[2px] font-mono-num text-[9px] font-extrabold text-cyan-200 tabular-nums whitespace-nowrap"
                  >
                    🏰 {t1AliveTowers}/{t1Towers.length}
                  </span>
                )}
                {!isMoba && tactical.team1Base.turretActive && (
                  <span
                    aria-label={isEn ? 'Base Turret Active' : 'Pháo Tháp Đang Hoạt Động'}
                    className="hidden sm:inline-block w-1.5 h-1.5 rounded-full bg-amber-300 shadow-[0_0_6px_#fde047]"
                  />
                )}
                {tactical.team1InFountain && (
                  <span className="px-1 py-[1px] rounded bg-emerald-500/25 border border-emerald-300/85 text-[8.5px] font-black text-emerald-200 whitespace-nowrap">
                    {isEn ? '+HEAL' : '+HỒI'}
                  </span>
                )}
                {tactical.team1Base.underAttack && (
                  <span className="px-1 py-[1px] rounded bg-rose-600 border border-rose-200 text-[8.5px] font-black text-white whitespace-nowrap animate-pulse">
                    {isEn ? '⚠ ALERT' : '⚠ BỊ ĐÁNH'}
                  </span>
                )}
              </div>
              <span className="font-mono-num text-[9.5px] font-extrabold text-amber-200 tabular-nums shrink-0">
                {t1Hp.toLocaleString('en-US')}/{Math.round(t1Max).toLocaleString('en-US')}
              </span>
            </div>

            <div
              className={`relative h-2.5 w-full rounded-full bg-[#091224] border overflow-hidden ${
                tactical.team1Base.underAttack
                  ? 'border-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.65)]'
                  : 'border-cyan-400/55'
              }`}
            >
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-cyan-500 via-sky-400 to-amber-300 shadow-[0_0_10px_rgba(34,211,238,0.65)] transition-[width] duration-150"
                style={{ width: `${t1Pct}%` }}
              >
                <div className="absolute inset-x-0 top-0 h-[45%] bg-white/25" />
              </div>
            </div>
          </div>

          {/* CENTER: OBJECTIVE ORBS + MOBA MINION/WAVE CHIP OR TACTICAL SCORE */}
          <div className="tt-mid flex flex-col items-center gap-1 shrink-0 px-1">
            {tactical.objectives.length > 0 && (
              <div className="flex items-center gap-2">
                {tactical.objectives.map((obj) => {
                  const pct = Math.max(0, Math.min(100, obj.capturePct));
                  const dashOffset = ringCircumference * (1 - pct / 100);
                  const arcStroke = obj.contested
                    ? '#e879f9'
                    : obj.capturingTeam === 1
                      ? '#22d3ee'
                      : obj.capturingTeam === 2
                        ? '#fb7185'
                        : obj.ownerTeam === 1
                          ? '#22d3ee'
                          : obj.ownerTeam === 2
                            ? '#fb7185'
                            : '#fbbf24';
                  const nodeClass = obj.contested
                    ? 'border-fuchsia-400 bg-fuchsia-950/85 text-fuchsia-100 animate-pulse shadow-[0_0_10px_rgba(217,70,239,0.8)]'
                    : obj.ownerTeam === 1
                      ? 'border-cyan-300 bg-cyan-950/90 text-cyan-100 shadow-[0_0_8px_rgba(34,211,238,0.65)]'
                      : obj.ownerTeam === 2
                        ? 'border-rose-400 bg-rose-950/90 text-rose-100 shadow-[0_0_8px_rgba(244,63,94,0.65)]'
                        : 'border-amber-400/70 bg-amber-950/45 text-amber-200';
                  const buffText =
                    getLocalizedFightText(obj.buffShort ?? '', isEn ? 'en' : 'vi') ||
                    (isEn
                      ? DEFAULT_OBJECTIVE_BUFF_SHORT[obj.id].en
                      : DEFAULT_OBJECTIVE_BUFF_SHORT[obj.id].vi);

                  return (
                    <div
                      key={obj.id}
                      className="flex flex-col items-center leading-none"
                      title={`${getLocalizedFightText(obj.label || obj.id, isEn ? 'en' : 'vi')} (${buffText})`}
                    >
                      <div
                        className={`relative w-7 h-7 rounded-full border flex items-center justify-center ${nodeClass}`}
                      >
                        <svg
                          width="28"
                          height="28"
                          viewBox="0 0 28 28"
                          aria-hidden="true"
                          className="absolute inset-0 -rotate-90 pointer-events-none"
                        >
                          <circle
                            cx="14"
                            cy="14"
                            r={ringRadius}
                            fill="none"
                            stroke="rgba(148,163,184,0.2)"
                            strokeWidth="2.2"
                          />
                          {pct > 0 && (
                            <circle
                              cx="14"
                              cy="14"
                              r={ringRadius}
                              fill="none"
                              stroke={arcStroke}
                              strokeWidth="2.4"
                              strokeLinecap="round"
                              strokeDasharray={ringCircumference}
                              strokeDashoffset={dashOffset}
                            />
                          )}
                        </svg>
                        <span className="relative z-10 font-impact text-[11px] font-black leading-none">
                          {obj.id}
                        </span>
                      </div>
                      <span className="tt-buff mt-0.5 text-[8px] font-bold tracking-tight text-slate-300 whitespace-nowrap">
                        {buffText}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {isMoba && tactical.objectives.length === 0 && (
              <div className="flex items-center gap-1.5 leading-none">
                <span className="font-impact text-[10px] font-black tracking-wider uppercase text-amber-300/90 whitespace-nowrap">
                  {isEn ? 'TOWER SIEGE' : 'PHÁ TRỤ'}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-1.5 leading-none">
              {showMobaScoreboard ? (
                <span
                  data-testid="moba-team-kill-score"
                  className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/70 bg-[#081022] px-2.5 py-[2.5px] font-mono-num text-[11px] font-black tabular-nums shadow-[0_0_12px_rgba(251,191,36,0.22)] whitespace-nowrap"
                >
                  <span className="text-cyan-300">{p1Kills}</span>
                  <span className="font-impact text-[9px] uppercase tracking-widest text-amber-300">
                    VS
                  </span>
                  <span className="text-rose-400">{p2Kills}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-700/90 bg-[#0a1224] px-2 py-[2px] font-mono-num text-[9.5px] font-extrabold tabular-nums">
                  <span className="text-cyan-300">{Math.round(tactical.team1Score)}</span>
                  <span className="text-slate-500">vs</span>
                  <span className="text-rose-300">{Math.round(tactical.team2Score)}</span>
                  <span className="text-slate-400 text-[8.5px]">/{Math.round(tactical.maxScore)}</span>
                </span>
              )}
              {tactical.dominationTeam !== 0 && (
                <span className="inline-flex items-center gap-0.5 rounded-full border border-amber-300 bg-amber-400/25 px-1.5 py-[2px] text-[8.5px] font-black uppercase tracking-wider text-amber-200 animate-pulse whitespace-nowrap">
                  <span>{isEn ? '3/3 DOMINATION!' : '3/3 ÁP ĐẢO!'}</span>
                </span>
              )}
            </div>
          </div>

          {/* RIGHT: PHE ĐỊCH (ENEMY STRONGHOLD / NEXUS — MIRRORED) */}
          <div className="min-w-0 flex flex-col gap-1">
            <div className="tt-side flex items-center justify-between gap-1 flex-row-reverse text-[10px] font-bold leading-none">
              <div className="flex items-center gap-1 flex-row-reverse min-w-0">
                {isMoba ? (
                  <span
                    data-testid="moba-team2-faction-badge"
                    className={`inline-flex items-center gap-0.5 rounded border px-1.5 py-[2px] text-[9px] font-black uppercase tracking-wider whitespace-nowrap ${t2FactionBadgeClass}`}
                  >
                    {team2IsMarine
                      ? isEn
                        ? '⚓ MARINES'
                        : '⚓ HẢI QUÂN'
                      : isEn
                        ? '🏴‍☠️ PIRATES'
                        : '🏴‍☠️ HẢI TẶC'}
                  </span>
                ) : (
                  <>
                    <StrongholdCrestSvg tone="enemy" />
                    <span className="font-impact tracking-wider uppercase text-rose-200 whitespace-nowrap">
                      {isEn ? 'ENEMY BASE' : 'NHÀ ĐỊCH'}
                    </span>
                  </>
                )}
                {isMoba && (
                  <span
                    data-testid="moba-team2-towers-count"
                    className="inline-flex items-center gap-0.5 rounded border border-rose-400/50 bg-[#240a14] px-1.5 py-[2px] font-mono-num text-[9px] font-extrabold text-rose-200 tabular-nums whitespace-nowrap"
                  >
                    {t2AliveTowers}/{t2Towers.length} 🏰
                  </span>
                )}
                {!isMoba && tactical.team2Base.turretActive && (
                  <span
                    aria-label={isEn ? 'Enemy Turret Active' : 'Pháo Tháp Địch Hoạt Động'}
                    className="hidden sm:inline-block w-1.5 h-1.5 rounded-full bg-rose-400 shadow-[0_0_6px_#fb7185]"
                  />
                )}
                {tactical.team2Base.underAttack && (
                  <span className="px-1 py-[1px] rounded bg-amber-400 border border-amber-100 text-[8.5px] font-black text-stone-950 whitespace-nowrap animate-pulse">
                    {isEn ? '💥 SIEGE!' : '💥 PHÁ NHÀ!'}
                  </span>
                )}
                {tactical.team2InFountain && (
                  <span className="px-1 py-[1px] rounded bg-rose-500/25 border border-rose-300/75 text-[8.5px] font-black text-rose-200 whitespace-nowrap">
                    {isEn ? '+HEAL' : '+HỒI'}
                  </span>
                )}
              </div>
              <span className="font-mono-num text-[9.5px] font-extrabold text-rose-200 tabular-nums shrink-0">
                {t2Hp.toLocaleString('en-US')}/{Math.round(t2Max).toLocaleString('en-US')}
              </span>
            </div>

            <div
              className={`relative h-2.5 w-full rounded-full bg-[#1a0912] border overflow-hidden ${
                tactical.team2Base.underAttack
                  ? 'border-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.7)]'
                  : 'border-rose-400/55'
              }`}
            >
              <div
                className="absolute inset-y-0 right-0 rounded-full bg-gradient-to-l from-rose-600 via-red-500 to-amber-400 shadow-[0_0_10px_rgba(244,63,94,0.65)] transition-[width] duration-150"
                style={{ width: `${t2Pct}%` }}
              >
                <div className="absolute inset-x-0 top-0 h-[45%] bg-white/25" />
              </div>
            </div>
          </div>
        </div>

        {/* LIVE MOBA K/D/A, MINIONS (CS), TOWERS & KILL STREAK SCOREBOARD STRIP */}
        {showMobaScoreboard && (
          <div
            data-testid="moba-kda-scoreboard-strip"
            className="mt-1.5 pt-1 border-t border-slate-800/90 flex flex-wrap items-center justify-center gap-1.5 text-[9.5px] font-mono-num font-extrabold leading-none tabular-nums"
          >
            <span
              data-testid="moba-kda-badge"
              className="inline-flex items-center gap-1 rounded-md border border-cyan-400/45 bg-[#081326] px-2 py-[2.5px] text-slate-100 whitespace-nowrap"
            >
              <span className="text-amber-300">⚔️ K/D/A:</span>
              <span className="text-cyan-300">{p1Kills}</span>
              <span className="text-slate-500">/</span>
              <span className="text-rose-300">{p1Deaths}</span>
              <span className="text-slate-500">/</span>
              <span className="text-amber-200">{p1Assists}</span>
            </span>

            <span
              data-testid="moba-minion-wave-chip"
              className="inline-flex items-center gap-1 rounded-md border border-amber-400/45 bg-[#0a1326] px-2 py-[2.5px] text-amber-200 whitespace-nowrap"
            >
              <span>
                {isMoba
                  ? isEn
                    ? `⚔️ ${minionKills} CS · Wave ${nextWaveSec}s`
                    : `⚔️ ${minionKills} Lính · Đợt ${nextWaveSec}s`
                  : isEn
                    ? `⚔️ ${minionKills} CS`
                    : `⚔️ ${minionKills} Lính`}
              </span>
            </span>

            <span
              data-testid="moba-towers-destroyed-badge"
              className="inline-flex items-center gap-1 rounded-md border border-orange-400/45 bg-[#1b1018] px-2 py-[2.5px] text-orange-200 whitespace-nowrap"
              title={isEn ? 'Enemy Towers Destroyed' : 'Số Trụ Địch Đã Phá'}
            >
              <span>🏰 {p1TowersDestroyed}</span>
            </span>

            {p1Streak >= 2 && (
              <span
                data-testid="moba-kill-streak-badge"
                className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-gradient-to-r from-orange-600 to-rose-600 px-2 py-[2.5px] text-white font-black uppercase tracking-wide shadow-[0_0_12px_rgba(249,115,22,0.75)] whitespace-nowrap"
              >
                <span>{isEn ? `🔥 ${p1Streak} STREAK` : `🔥 ${p1Streak} CHUỖI`}</span>
              </span>
            )}

            {isMoba && (kingKongMonster || kingKongEvolved) && (
              <span
                data-testid="moba-boss-kingkong-pill"
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-[2.5px] font-black whitespace-nowrap ${
                  kingKongMonster && !kingKongMonster.alive
                    ? 'border-purple-500/45 bg-[#120b24] text-purple-300/80'
                    : kingKongEvolved
                      ? 'border-amber-300 bg-[#2d0c4e] text-amber-200 shadow-[0_0_12px_rgba(192,132,252,0.7)] animate-pulse'
                      : 'border-purple-400/75 bg-[#1b0b33] text-purple-200'
                }`}
                title={
                  isEn
                    ? 'Oars Pit (Thriller Bark · 15m Shadow Tyrant: +45% DMG)'
                    : 'Hang Ma Nhân Oars (Phút 15 Bạo Chúa Bóng Đêm: +45% DAM)'
                }
              >
                <span>
                  {kingKongMonster && !kingKongMonster.alive
                    ? `${kingKongEvolved ? '👑' : '👹'} ${Math.ceil(kingKongMonster.respawnSec)}s`
                    : kingKongEvolved
                      ? '👑 Oars 15p!'
                      : '👹 Oars'}
                </span>
              </span>
            )}

            {isMoba && seaDragonMonster && (
              <span
                data-testid="moba-boss-dragon-pill"
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-[2.5px] font-black whitespace-nowrap ${
                  seaDragonMonster.alive
                    ? 'border-teal-400/80 bg-[#062426] text-teal-200'
                    : 'border-teal-500/35 bg-[#09181a] text-teal-300/70'
                }`}
                title={
                  isEn
                    ? 'Lord of the Coast Pit (Episode 1 Sea King)'
                    : 'Hang Hải Vương Tập 1 (Chúa Tể Cận Bờ)'
                }
              >
                <span>
                  {seaDragonMonster.alive
                    ? isEn
                      ? '🐍 Sea King'
                      : '🐍 Hải Vương'
                    : `🐍 ${Math.ceil(seaDragonMonster.respawnSec)}s`}
                </span>
              </span>
            )}
          </div>
        )}
      </div>

      {/* URGENT CENTER-TOP MOBA TACTICAL STATUS PILLS (COMPACT, NEVER BLOCKING COMBAT) */}
      {(tactical.p1UnderEnemyTowerAggro || tactical.p1InBush || p2RespawnSec > 0) && (
        <div className="mt-1.5 flex flex-col items-center gap-1 pointer-events-none">
          {p2RespawnSec > 0 && (
            <div
              data-testid="moba-enemy-respawn-pill"
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-[#052e20] px-3.5 py-0.5 text-[10.5px] sm:text-[11px] font-black uppercase tracking-wide text-emerald-100 shadow-[0_0_20px_rgba(16,185,129,0.78)] whitespace-nowrap tabular-nums"
            >
              <span>
                {isEn
                  ? `⚡ ENEMY RESPAWN: ${Math.ceil(p2RespawnSec)}s · PUSH TOWERS!`
                  : `⚡ ĐỊCH HỒI SINH: ${Math.ceil(p2RespawnSec)}s · ĐẨY TRỤ!`}
              </span>
            </div>
          )}

          {tactical.p1UnderEnemyTowerAggro && (
            <div
              data-testid="moba-tower-aggro-alert"
              className="inline-flex items-center gap-1.5 rounded-full border-2 border-amber-300 bg-rose-700 px-3.5 py-1 text-[11px] sm:text-xs font-black uppercase tracking-wide text-white shadow-[0_0_24px_rgba(244,63,94,0.92)] animate-pulse whitespace-nowrap"
            >
              <span>
                {isEn
                  ? '🎯 ENEMY TOWER LOCK! EXIT TURRET RING!'
                  : '🎯 BỊ TRỤ ĐỊCH KHÓA! LÙI KHỎI VÒNG TRÒN!'}
              </span>
            </div>
          )}

          {tactical.p1InBush && (
            <div
              data-testid="moba-bush-stealth-pill"
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-[#052e20] px-3 py-0.5 text-[10.5px] sm:text-[11px] font-black uppercase tracking-wide text-emerald-100 shadow-[0_0_18px_rgba(16,185,129,0.75)] whitespace-nowrap"
            >
              <span>{isEn ? '🌿 BUSH STEALTH' : '🌿 ẨN THÂN TRONG BỤI'}</span>
              {tactical.p1AmbushReady && (
                <span className="text-amber-300">
                  {isEn ? '· ⚡ +25% AMBUSH' : '· ⚡ +25% PHỤC KÍCH'}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

const TacticalMinimapRadar = memo(function TacticalMinimapRadar({
  tactical,
  isEn,
  p1CharacterId = 'luffy',
  p2CharacterId = 'kaido',
  touch = false,
  onPeekMobaMap,
}: {
  tactical: TacticalBattlefieldHudExt;
  /** On-screen buttons own the lower right corner: the map moves to the left. */
  touch?: boolean;
  isEn: boolean;
  p1CharacterId?: CharacterId;
  p2CharacterId?: CharacterId;
  onPeekMobaMap?: (target: { x: number; z: number } | null) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [localPeekTarget, setLocalPeekTarget] = useState<{ x: number; z: number } | null>(null);
  const mapBoxRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const dragMovedRef = useRef(false);
  const prevEnginePeekActiveRef = useRef<boolean>(false);

  // Sync local peek state when GameEngine cancels camera peek (e.g. player moves/attacks)
  useEffect(() => {
    const engineActive = Boolean(tactical.cameraPeekActive);
    if (prevEnginePeekActiveRef.current && !engineActive) {
      setLocalPeekTarget(null);
    }
    prevEnginePeekActiveRef.current = engineActive;
  }, [tactical.cameraPeekActive]);

  const mobaTowers = tactical.mobaTowers ?? [];
  const mobaBushes = tactical.mobaBushes ?? [];
  const mobaMinions = tactical.mobaMinions ?? [];
  const mobaMonsters = tactical.mobaMonsters ?? [];
  const mobaHeroActors = tactical.mobaHeroActors ?? [];
  const mobaHealthRelics = tactical.mobaHealthRelics ?? [];
  const p1ActiveBuffs = tactical.p1ActiveBuffs ?? [];
  const isMoba = mobaTowers.length > 0;

  const mobaStats = tactical.mobaStats;
  const p1Kills = Math.max(0, Math.round(mobaStats?.p1Kills ?? 0));
  const p1Deaths = Math.max(0, Math.round(mobaStats?.p1Deaths ?? 0));
  const p1Assists = Math.max(0, Math.round(mobaStats?.p1Assists ?? 0));
  const t2TotalTowers = isMoba ? mobaTowers.filter((t) => t.team === 2).length : 0;
  const t2AliveTowers = isMoba ? mobaTowers.filter((t) => t.team === 2 && t.alive).length : 0;
  const p1TowersDestroyed = Math.max(
    0,
    Math.round(mobaStats?.p1TowersDestroyed ?? Math.max(0, t2TotalTowers - t2AliveTowers))
  );
  const minionKills = Math.max(0, Math.round(tactical.p1MinionKills ?? 0));
  const radius = Math.max(1, tactical.arenaRadius);

  const grade = tactical.skillMetrics.tacticalGrade;
  const gradeToneClass =
    grade === 'SSS'
      ? 'border-amber-200 bg-gradient-to-r from-amber-400 via-fuchsia-400 to-cyan-300 text-stone-950 shadow-[0_0_10px_rgba(251,191,36,0.75)]'
      : grade === 'SS'
        ? 'border-amber-300 bg-gradient-to-r from-amber-500 to-orange-400 text-stone-950 shadow-[0_0_8px_rgba(245,158,11,0.65)]'
        : grade === 'S'
          ? 'border-amber-400/90 bg-amber-500/25 text-amber-200'
          : grade === 'A'
            ? 'border-cyan-400/80 bg-cyan-500/20 text-cyan-200'
            : 'border-slate-600 bg-slate-800/90 text-slate-200';

  // Square Arena-of-Valor / Liên Quân One Piece MOBA 5vs5 Interactive Mini-Map
  const S = 200;
  const mPad = 12;

  const clientToWorld = useCallback(
    (clientX: number, clientY: number): { x: number; z: number } | null => {
      const box = mapBoxRef.current;
      if (!box) return null;
      const rect = box.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
      const svgX = nx * S;
      const svgY = ny * S;
      const worldNormX = Math.max(-1, Math.min(1, ((svgX - mPad) / (S - mPad * 2)) * 2 - 1));
      const worldNormZ = Math.max(-1, Math.min(1, ((svgY - mPad) / (S - mPad * 2)) * 2 - 1));
      return {
        x: worldNormX * radius,
        z: worldNormZ * radius,
      };
    },
    [radius]
  );

  const handleReturnToHero = useCallback(() => {
    isDraggingRef.current = false;
    dragStartRef.current = null;
    dragMovedRef.current = false;
    setLocalPeekTarget(null);
    onPeekMobaMap?.(null);
  }, [onPeekMobaMap]);

  useEffect(() => {
    if (!isMoba || (!tactical.cameraPeekActive && !localPeekTarget)) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        handleReturnToHero();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMoba, tactical.cameraPeekActive, localPeekTarget, handleReturnToHero]);

  if (isMoba) {
    const mapX = (x: number) => {
      const norm = Math.max(-1, Math.min(1, x / radius));
      return mPad + ((norm + 1) / 2) * (S - mPad * 2);
    };
    const mapY = (z: number) => {
      const norm = Math.max(-1, Math.min(1, z / radius));
      return mPad + ((norm + 1) / 2) * (S - mPad * 2);
    };

    const turretTowers = mobaTowers.filter((t) => t.tier !== 'nexus');
    const nexusTowers = mobaTowers.filter((t) => t.tier === 'nexus');
    const kingKongMonster = mobaMonsters.find((m) => m.kind === 'king_kong');
    const seaDragonMonster = mobaMonsters.find((m) => m.kind === 'sea_dragon');
    const kingKongPitX = kingKongMonster ? mapX(kingKongMonster.x) : 58;
    const kingKongPitY = kingKongMonster ? mapY(kingKongMonster.z) : 58;
    const dragonPitX = seaDragonMonster ? mapX(seaDragonMonster.x) : 142;
    const dragonPitY = seaDragonMonster ? mapY(seaDragonMonster.z) : 142;

    const activePeekTarget = tactical.cameraPeekTarget ?? localPeekTarget;
    const isPeeking = Boolean(tactical.cameraPeekActive || localPeekTarget);
    const camBoxWorld = isPeeking && activePeekTarget ? activePeekTarget : tactical.p1Pos;
    const camCx = Math.max(22, Math.min(S - 22, mapX(camBoxWorld.x)));
    const camCy = Math.max(16, Math.min(S - 16, mapY(camBoxWorld.z)));

    // Build visible 5v5 hero tokens (fallback to P1/P2 if mobaHeroActors not yet populated)
    const radarLocalTeam = mobaHeroActors.find((h) => h.isPlayer)?.team ?? 1;
    const heroTokens: MobaHeroActorHudExt[] =
      mobaHeroActors.length > 0
        ? mobaHeroActors.filter((h) => h.alive && (h.team === radarLocalTeam || !h.inBush))
        : [
            {
              slotKey: 'p1_fallback',
              team: 1,
              characterId: p1CharacterId,
              name: isEn ? 'YOU' : 'BẠN',
              level: 15,
              x: tactical.p1Pos.x,
              z: tactical.p1Pos.z,
              yaw: Math.PI * 0.75,
              hpRatio: 1,
              alive: true,
              respawnSec: 0,
              isPlayer: true,
              inBush: Boolean(tactical.p1InBush),
            },
            {
              slotKey: 'p2_fallback',
              team: 2,
              characterId: p2CharacterId,
              name: isEn ? 'FOE' : 'ĐỊCH',
              level: 15,
              x: tactical.p2Pos.x,
              z: tactical.p2Pos.z,
              yaw: -Math.PI * 0.25,
              hpRatio: 1,
              alive: true,
              respawnSec: 0,
              isPlayer: false,
              inBush: false,
            },
          ];

    const handleMapPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button === 2) {
        e.preventDefault();
        handleReturnToHero();
        return;
      }
      const target = clientToWorld(e.clientX, e.clientY);
      if (!target) return;
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      isDraggingRef.current = true;
      dragStartRef.current = { x: e.clientX, y: e.clientY };
      dragMovedRef.current = false;
      setLocalPeekTarget(target);
      onPeekMobaMap?.(target);
    };

    const handleMapPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isDraggingRef.current) return;
      const start = dragStartRef.current;
      if (start) {
        const dx = e.clientX - start.x;
        const dy = e.clientY - start.y;
        if (dx * dx + dy * dy > 25) {
          dragMovedRef.current = true;
        }
      }
      const target = clientToWorld(e.clientX, e.clientY);
      if (!target) return;
      setLocalPeekTarget(target);
      onPeekMobaMap?.(target);
    };

    const handleMapPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      if (dragMovedRef.current) {
        // Hold-and-drag scrub auto-returns to hero on mouse-up
        setLocalPeekTarget(null);
        onPeekMobaMap?.(null);
      }
      dragStartRef.current = null;
      dragMovedRef.current = false;
    };

    const mapSizeClass = expanded ? 'w-[260px] h-[260px]' : 'w-[186px] h-[186px]';
    const panelWidthClass = expanded ? 'w-[260px]' : 'w-[186px]';

    return (
      <div
        data-testid="tactical-minimap-radar"
        className={`tt-map ${touch ? 'tt-touch' : ''} fixed right-3 bottom-[106px] lg:bottom-3 z-20 pointer-events-none flex flex-col items-end gap-1.5 [@media(max-width:1220px)]:origin-bottom-right [@media(max-width:1220px)]:scale-[0.84] [@media(max-height:700px)]:origin-bottom-right [@media(max-height:700px)]:scale-[0.8]`}
      >
        {/* ACTIVE ONE PIECE MONSTER BUFF PILLS STRIP */}
        {p1ActiveBuffs.length > 0 && (
          <div
            data-testid="moba-active-buffs"
            className={`${panelWidthClass} flex flex-wrap justify-end gap-1 pointer-events-none`}
          >
            {p1ActiveBuffs.map((buff) => (
              <div
                key={buff.id}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#060d1b] border px-2 py-[3px] text-[9px] font-extrabold text-slate-100 shadow-[0_4px_12px_rgba(0,0,0,0.85)] whitespace-nowrap tabular-nums"
                style={{
                  borderColor: buff.colorHex || '#facc15',
                  boxShadow: `0 0 10px ${buff.colorHex || '#facc15'}44`,
                }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: buff.colorHex || '#facc15' }}
                />
                <span className="truncate max-w-[155px]">{buff.label}</span>
                <span className="font-mono-num text-amber-200">
                  · {Math.max(1, Math.ceil(buff.remainingSec))}s
                </span>
              </div>
            ))}
          </div>
        )}

        {/* SQUARE ARENA-OF-VALOR / LIÊN QUÂN ONE PIECE INTERACTIVE 3D-PEEKING MINI-MAP */}
        <div
          ref={mapBoxRef}
          onPointerDown={handleMapPointerDown}
          onPointerMove={handleMapPointerMove}
          onPointerUp={handleMapPointerUp}
          onPointerCancel={handleMapPointerUp}
          onContextMenu={(e) => {
            e.preventDefault();
            handleReturnToHero();
          }}
          title={
            isEn
              ? 'Click or drag map to peek anywhere in 3D · Right-click to return'
              : 'Bấm hoặc kéo trên bản đồ để soi 3D đồng đội, địch & Oars · Chuột phải về tướng'
          }
          className={`relative ${mapSizeClass} rounded-xl bg-[#101824] border-2 ${
            isPeeking
              ? 'border-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.6)]'
              : 'border-amber-400/70 shadow-[0_12px_32px_rgba(0,0,0,0.9)]'
          } overflow-hidden pointer-events-auto cursor-crosshair select-none touch-none transition-[width,height] duration-150`}
        >
          <svg
            viewBox={`0 0 ${S} ${S}`}
            className="block w-full h-full pointer-events-none"
            aria-label={
              isEn
                ? 'One Piece 3D Battle Map'
                : 'Bản Đồ 3D One Piece'
            }
          >
            <defs>
              <linearGradient id="mobaRiverGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#0891b2" />
                <stop offset="50%" stopColor="#0e7490" />
                <stop offset="100%" stopColor="#0891b2" />
              </linearGradient>
              <linearGradient id="mobaRoadGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#526278" />
                <stop offset="50%" stopColor="#64748b" />
                <stop offset="100%" stopColor="#526278" />
              </linearGradient>
              <radialGradient id="allyBaseGlow" cx="15%" cy="85%" r="36%">
                <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="enemyBaseGlow" cx="85%" cy="15%" r="36%">
                <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* 1. Deep Slate Jungle Base Terrain */}
            <rect x="0" y="0" width={S} height={S} fill="#16202e" />

            {/* Textured Jungle Plateau Terraces & Dark Jungle Alcove Walls */}
            <g data-testid="moba-terrain-jungle">
              {/* Four angled jungle quadrant blocks */}
              <polygon points="34,34 150,34 94,90 34,90" fill="#1b2838" stroke="#0c131f" strokeWidth="2.2" />
              <polygon points="34,50 92,108 34,154" fill="#192534" stroke="#0c131f" strokeWidth="2.2" />
              <polygon points="108,108 166,46 166,154" fill="#192534" stroke="#0c131f" strokeWidth="2.2" />
              <polygon points="50,166 106,110 166,110 166,166" fill="#1b2838" stroke="#0c131f" strokeWidth="2.2" />

              {/* Jungle rock ridge walls (crisp AoV geometric walls) */}
              <path
                d="M 42 74 L 68 74 L 78 64 M 126 136 L 136 126 L 158 126"
                fill="none"
                stroke="#0b121c"
                strokeWidth="5.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 42 74 L 68 74 L 78 64 M 126 136 L 136 126 L 158 126"
                fill="none"
                stroke="#334155"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 122 44 L 122 66 L 138 82 M 62 118 L 78 134 L 78 156"
                fill="none"
                stroke="#0b121c"
                strokeWidth="5.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 122 44 L 122 66 L 138 82 M 62 118 L 78 134 L 78 156"
                fill="none"
                stroke="#334155"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>

            {/* 2. Diagonal Turquoise Grand Line River (NW -> SE) & Boss Pits */}
            <g data-testid="moba-grandline-river">
              <path
                d="M 16 16 L 184 184"
                fill="none"
                stroke="#082f44"
                strokeWidth="27"
                strokeLinecap="round"
              />
              <path
                d="M 16 16 L 184 184"
                fill="none"
                stroke="url(#mobaRiverGrad)"
                strokeWidth="20"
                strokeLinecap="round"
              />
              <path
                d="M 22 22 L 178 178"
                fill="none"
                stroke="#22d3ee"
                strokeOpacity="0.34"
                strokeWidth="7.5"
                strokeLinecap="round"
                strokeDasharray="12 6"
              />

              {/* NW Ma Nhân Oars River Pit Alcove */}
              <circle
                cx={kingKongPitX}
                cy={kingKongPitY}
                r="14.5"
                fill="#110c21"
                stroke="#4c1d95"
                strokeWidth="2.4"
              />
              <circle
                cx={kingKongPitX}
                cy={kingKongPitY}
                r="11.2"
                fill="#1c1133"
                stroke="#a855f7"
                strokeOpacity="0.55"
                strokeWidth="1"
                strokeDasharray="3 2"
              />

              {/* SE Hải Vương Tập 1 (Lord of the Coast) Turquoise/Gold River Pit Alcove */}
              <circle
                cx={dragonPitX}
                cy={dragonPitY}
                r="14"
                fill="#062224"
                stroke="#0f766e"
                strokeWidth="2.4"
              />
              <circle
                cx={dragonPitX}
                cy={dragonPitY}
                r="10.8"
                fill="#0a2e30"
                stroke="#facc15"
                strokeOpacity="0.6"
                strokeWidth="1"
                strokeDasharray="3 2"
              />
            </g>

            {/* 3. Three Sleek Grey Stone Roads (Top Perimeter, Diagonal Mid, Bot Perimeter) */}
            <g data-testid="moba-radar-lanes">
              {/* Road dark stone curbs */}
              <path
                d="M 22 178 L 19 148 L 19 30 Q 19 19 30 19 L 148 19 L 178 22"
                fill="none"
                stroke="#0c121e"
                strokeWidth="15.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 22 178 L 52 181 L 170 181 Q 181 181 181 170 L 181 52 L 178 22"
                fill="none"
                stroke="#0c121e"
                strokeWidth="15.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <line
                x1="22"
                y1="178"
                x2="178"
                y2="22"
                stroke="#0c121e"
                strokeWidth="15"
                strokeLinecap="round"
              />

              {/* Sleek grey stone surface */}
              <path
                d="M 22 178 L 19 148 L 19 30 Q 19 19 30 19 L 148 19 L 178 22"
                fill="none"
                stroke="url(#mobaRoadGrad)"
                strokeWidth="11.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 22 178 L 52 181 L 170 181 Q 181 181 181 170 L 181 52 L 178 22"
                fill="none"
                stroke="url(#mobaRoadGrad)"
                strokeWidth="11.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <line
                x1="22"
                y1="178"
                x2="178"
                y2="22"
                stroke="url(#mobaRoadGrad)"
                strokeWidth="10.8"
                strokeLinecap="round"
              />

              {/* Crisp center lane road sheen */}
              <path
                d="M 24 176 L 19 148 L 19 30 Q 19 19 30 19 L 148 19 L 176 24"
                fill="none"
                stroke="#94a3b8"
                strokeOpacity="0.32"
                strokeWidth="4.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 24 176 L 52 181 L 170 181 Q 181 181 181 170 L 181 52 L 176 24"
                fill="none"
                stroke="#94a3b8"
                strokeOpacity="0.32"
                strokeWidth="4.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <line
                x1="24"
                y1="176"
                x2="176"
                y2="24"
                stroke="#94a3b8"
                strokeOpacity="0.35"
                strokeWidth="4"
                strokeLinecap="round"
              />

              {/* Center Mid River Bridge Stone Platform */}
              <polygon
                points="100,88 112,100 100,112 88,100"
                fill="#5a6b82"
                stroke="#94a3b8"
                strokeOpacity="0.45"
                strokeWidth="1"
              />
            </g>

            {/* SW Ally Blue Base Courtyard & NE Enemy Red Base Courtyard */}
            <rect x="0" y="0" width={S} height={S} fill="url(#allyBaseGlow)" />
            <rect x="0" y="0" width={S} height={S} fill="url(#enemyBaseGlow)" />
            <path
              d="M 0 144 L 38 144 L 56 162 L 56 200 L 0 200 Z"
              fill="#0c2640"
              stroke="#38bdf8"
              strokeOpacity="0.65"
              strokeWidth="1.4"
            />
            <path
              d="M 144 0 L 200 0 L 200 56 L 162 56 L 144 38 Z"
              fill="#3b0c1e"
              stroke="#fb7185"
              strokeOpacity="0.65"
              strokeWidth="1.4"
            />

            <g data-testid="moba-radar-bushes">
              {mobaBushes.map(({ id, p1Inside, x, z, radius: bushRadius }) => {
                const shape = REACTIVE_BUSH_BY_ID.get(id)?.shape;
                if (shape?.kind !== 'polygon') {
                  return <ellipse key={id} cx={mapX(x)} cy={mapY(z)}
                    rx={Math.max(2, mapX(x + bushRadius) - mapX(x))}
                    ry={Math.max(1.4, (mapY(z + bushRadius) - mapY(z)) * 0.73)}
                    fill={p1Inside ? '#52dcb6' : '#258065'} fillOpacity="0.65" />;
                }
                return (
                  <polygon
                    key={id}
                    points={shape.points.map(([x, z]) => `${mapX(x)},${mapY(z)}`).join(' ')}
                    fill={p1Inside ? '#52dcb6' : '#258065'}
                    fillOpacity={p1Inside ? 0.9 : 0.62}
                    stroke={p1Inside ? '#bcffe4' : '#58ac90'}
                    strokeOpacity={p1Inside ? 1 : 0.72}
                    strokeWidth={p1Inside ? 1.2 : 0.6}
                  />
                );
              })}
            </g>

            {/* 5. 6 Bright Green '+' Health Relics behind outer towers */}
            {mobaHealthRelics.length > 0 && (
              <g data-testid="moba-radar-health-relics">
                {mobaHealthRelics.map((relic) => {
                  if (!relic.available) return null;
                  const rx = mapX(relic.x);
                  const ry = mapY(relic.z);
                  return (
                    <g key={`relic-${relic.id}`}>
                      <circle
                        cx={rx}
                        cy={ry}
                        r="4.7"
                        fill="#052e16"
                        stroke="#4ade80"
                        strokeWidth="1.1"
                      />
                      <line
                        x1={rx}
                        y1={ry - 2.7}
                        x2={rx}
                        y2={ry + 2.7}
                        stroke="#4ade80"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                      <line
                        x1={rx - 2.7}
                        y1={ry}
                        x2={rx + 2.7}
                        y2={ry}
                        stroke="#4ade80"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                    </g>
                  );
                })}
              </g>
            )}

            {/* 6. One Piece Jungle & Boss Icons (Oars NW, Hải Vương Tập 1 SE, Red/Blue Buffs, Small Camps) */}
            {mobaMonsters.length > 0 && (
              <g data-testid="moba-radar-monsters">
                {mobaMonsters.map((monster) => {
                  const mx = mapX(monster.x);
                  const my = mapY(monster.z);
                  const hpPct =
                    monster.maxHp > 0
                      ? Math.max(0, Math.min(1, monster.hp / monster.maxHp))
                      : 1;

                  if (monster.kind === 'king_kong') {
                    const evolved = Boolean(monster.evolved15Min || tactical.kingKongEvolved15Min);
                    const oarsTitle = getLocalizedFightText(
                      evolved ? 'Bạo Chúa Oars 15p (+45% DAM)' : 'Ma Nhân Oars (Thriller Bark)',
                      isEn ? 'en' : 'vi'
                    );
                    if (!monster.alive) {
                      return (
                        <g key={`monster-${monster.id}`} aria-label={oarsTitle}>
                          <title>{oarsTitle}</title>
                          <circle
                            cx={mx}
                            cy={my}
                            r="8.2"
                            fill="#120921"
                            stroke="#9333ea"
                            strokeWidth="1.1"
                            strokeDasharray="2 1.5"
                          />
                          <text
                            x={mx}
                            y={my + 2.7}
                            textAnchor="middle"
                            fill="#d8b4fe"
                            fontSize="7"
                            fontWeight="900"
                            fontFamily="monospace"
                          >
                            {Math.max(1, Math.ceil(monster.respawnSec))}s
                          </text>
                        </g>
                      );
                    }
                    return (
                      <g key={`monster-${monster.id}`} aria-label={oarsTitle}>
                        <title>{oarsTitle}</title>
                        {evolved && (
                          <>
                            <circle
                              cx={mx}
                              cy={my}
                              r="12.4"
                              fill="rgba(250,204,21,0.18)"
                              stroke="#facc15"
                              strokeWidth="1.6"
                              className="animate-pulse"
                            />
                            {/* Golden Tyrant Crown Ring Spike */}
                            <path
                              d={`M ${mx - 4.2} ${my - 9.2} L ${mx - 2.8} ${my - 12.6} L ${mx - 1.1} ${my - 10.2} L ${mx} ${my - 13.4} L ${mx + 1.1} ${my - 10.2} L ${mx + 2.8} ${my - 12.6} L ${mx + 4.2} ${my - 9.2} Z`}
                              fill="#fde047"
                              stroke="#713f12"
                              strokeWidth="0.65"
                            />
                          </>
                        )}
                        <circle
                          cx={mx}
                          cy={my}
                          r="9.4"
                          fill={evolved ? '#4c0d3d' : '#2e0744'}
                          stroke={evolved ? '#fde047' : '#d946ef'}
                          strokeWidth={evolved ? '1.8' : '1.5'}
                        />
                        {/* Twin Curved White-Gold Oars Bull Horns */}
                        <path
                          d={`M ${mx - 3.2} ${my - 2.2} Q ${mx - 8.4} ${my - 3.6} ${mx - 6.6} ${my - 7.8} Q ${mx - 5.2} ${my - 5.4} ${mx - 2.2} ${my - 3.8} Z`}
                          fill="#fef3c7"
                          stroke="#92400e"
                          strokeWidth="0.6"
                        />
                        <path
                          d={`M ${mx + 3.2} ${my - 2.2} Q ${mx + 8.4} ${my - 3.6} ${mx + 6.6} ${my - 7.8} Q ${mx + 5.2} ${my - 5.4} ${mx + 2.2} ${my - 3.8} Z`}
                          fill="#fef3c7"
                          stroke="#92400e"
                          strokeWidth="0.6"
                        />
                        {/* Crimson-Purple Oars Demon Skull Face */}
                        <path
                          d={`M ${mx - 4.4} ${my - 3.2} L ${mx} ${my - 4.6} L ${mx + 4.4} ${my - 3.2} L ${mx + 5.0} ${my + 1.6} L ${mx + 2.8} ${my + 5.2} L ${mx - 2.8} ${my + 5.2} L ${mx - 5.0} ${my + 1.6} Z`}
                          fill={evolved ? '#dc2626' : '#a21caf'}
                          stroke="#1a0324"
                          strokeWidth="0.75"
                        />
                        {/* Glowing Demon Eyes */}
                        <circle cx={mx - 2.0} cy={my - 0.5} r="1.15" fill={evolved ? '#fef08a' : '#fde047'} />
                        <circle cx={mx + 2.0} cy={my - 0.5} r="1.15" fill={evolved ? '#fef08a' : '#fde047'} />
                        {/* Oars Fanged Maw */}
                        <path
                          d={`M ${mx - 2.6} ${my + 2.3} L ${mx - 1.4} ${my + 3.6} L ${mx} ${my + 2.5} L ${mx + 1.4} ${my + 3.6} L ${mx + 2.6} ${my + 2.3}`}
                          fill="none"
                          stroke="#fffbeb"
                          strokeWidth="0.95"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        {hpPct < 0.99 && (
                          <g>
                            <rect x={mx - 7} y={my + 10} width="14" height="2.2" rx="1" fill="#090d16" />
                            <rect
                              x={mx - 7}
                              y={my + 10}
                              width={(14 * hpPct).toFixed(1)}
                              height="2.2"
                              rx="1"
                              fill={evolved ? '#facc15' : '#e879f9'}
                            />
                          </g>
                        )}
                      </g>
                    );
                  }

                  if (monster.kind === 'sea_dragon') {
                    const seaKingTitle = isEn
                      ? 'Lord of the Coast (Ep. 1 Sea King)'
                      : 'Hải Vương Tập 1 (Chúa Tể Cận Bờ)';
                    if (!monster.alive) {
                      return (
                        <g key={`monster-${monster.id}`} aria-label={seaKingTitle}>
                          <title>{seaKingTitle}</title>
                          <circle
                            cx={mx}
                            cy={my}
                            r="8"
                            fill="#062224"
                            stroke="#14b8a6"
                            strokeWidth="1.1"
                            strokeDasharray="2 1.5"
                          />
                          <text
                            x={mx}
                            y={my + 2.7}
                            textAnchor="middle"
                            fill="#99f6e4"
                            fontSize="7"
                            fontWeight="900"
                            fontFamily="monospace"
                          >
                            {Math.max(1, Math.ceil(monster.respawnSec))}s
                          </text>
                        </g>
                      );
                    }
                    return (
                      <g key={`monster-${monster.id}`} aria-label={seaKingTitle}>
                        <title>{seaKingTitle}</title>
                        <circle
                          cx={mx}
                          cy={my}
                          r="9.0"
                          fill="#052e2b"
                          stroke="#facc15"
                          strokeWidth="1.6"
                        />
                        <circle
                          cx={mx}
                          cy={my}
                          r="7.4"
                          fill="none"
                          stroke="#2dd4bf"
                          strokeOpacity="0.55"
                          strokeWidth="0.8"
                        />
                        {/* Jagged Golden Dorsal Fin Crest */}
                        <path
                          d={`M ${mx - 5.8} ${my + 1.4} L ${mx - 6.6} ${my - 2.6} L ${mx - 3.8} ${my - 2.2} L ${mx - 3.6} ${my - 5.8} L ${mx - 0.8} ${my - 3.8} L ${mx + 1.2} ${my - 6.0} L ${mx + 2.6} ${my - 3.2} Z`}
                          fill="#facc15"
                          stroke="#713f12"
                          strokeWidth="0.55"
                        />
                        {/* Coiled Emerald-Gold Episode 1 Sea King Serpent Body & Snarling Head */}
                        <path
                          d={`M ${mx - 4.4} ${my + 4.8} Q ${mx - 6.2} ${my + 0.8} ${mx - 2.8} ${my - 2.2} Q ${mx + 0.6} ${my - 4.6} ${mx + 5.6} ${my - 1.6} L ${mx + 3.2} ${my + 0.4} L ${mx + 5.2} ${my + 2.2} Q ${mx + 1.2} ${my + 4.4} ${mx - 1.6} ${my + 2.2} Q ${mx - 2.4} ${my + 4.2} ${mx - 4.4} ${my + 4.8} Z`}
                          fill="#10b981"
                          stroke="#022c22"
                          strokeWidth="0.7"
                        />
                        {/* Glowing Crimson Sea King Eye */}
                        <circle cx={mx + 1.4} cy={my - 1.8} r="1.35" fill="#ef4444" stroke="#450a0a" strokeWidth="0.4" />
                        <circle cx={mx + 1.7} cy={my - 2.1} r="0.45" fill="#fef08a" />
                        {/* Serpent Fang */}
                        <path
                          d={`M ${mx + 3.0} ${my + 0.2} L ${mx + 4.1} ${my + 1.1}`}
                          stroke="#fffbeb"
                          strokeWidth="0.85"
                          strokeLinecap="round"
                        />
                        {hpPct < 0.99 && (
                          <g>
                            <rect x={mx - 7} y={my + 9.6} width="14" height="2.2" rx="1" fill="#090d16" />
                            <rect
                              x={mx - 7}
                              y={my + 9.6}
                              width={(14 * hpPct).toFixed(1)}
                              height="2.2"
                              rx="1"
                              fill="#2dd4bf"
                            />
                          </g>
                        )}
                      </g>
                    );
                  }

                  if (monster.kind === 'red_buff' || monster.kind === 'blue_buff') {
                    const isRed = monster.kind === 'red_buff';
                    if (!monster.alive) {
                      return (
                        <g key={`monster-${monster.id}`} opacity="0.55">
                          <circle
                            cx={mx}
                            cy={my}
                            r="4.2"
                            fill="#0f172a"
                            stroke={isRed ? '#ea580c' : '#0284c7'}
                            strokeWidth="0.9"
                          />
                        </g>
                      );
                    }
                    return (
                      <g key={`monster-${monster.id}`}>
                        <circle
                          cx={mx}
                          cy={my}
                          r="5.6"
                          fill={isRed ? '#7c2d12' : '#0c4a6e'}
                          stroke={isRed ? '#fb923c' : '#38bdf8'}
                          strokeWidth="1.3"
                        />
                        <polygon
                          points={`${mx},${my - 3.3} ${mx + 3.1},${my} ${mx},${my + 3.3} ${mx - 3.1},${my}`}
                          fill={isRed ? '#fde047' : '#bae6fd'}
                        />
                      </g>
                    );
                  }

                  // small_camp
                  if (!monster.alive) return null;
                  return (
                    <circle
                      key={`monster-${monster.id}`}
                      cx={mx}
                      cy={my}
                      r="3.2"
                      fill="#eab308"
                      stroke="#422006"
                      strokeWidth="0.9"
                    />
                  );
                })}
              </g>
            )}

            {/* 7. 12 Outer & Inner Lane Turrets (Crisp AoV Chess-Rook Silhouettes) */}
            <g data-testid="moba-radar-turrets">
              {turretTowers.map((tower) => {
                const tx = mapX(tower.x);
                const ty = mapY(tower.z);
                const isTeam1 = tower.team === 1;
                const isHot = Boolean(tower.alive && (tower.underAttack || tower.targetingHero));
                const hpPct =
                  tower.maxHp > 0 ? Math.max(0, Math.min(1, tower.hp / tower.maxHp)) : 0;

                if (!tower.alive) {
                  return (
                    <g key={`tower-${tower.id}`} opacity="0.52">
                      <circle
                        cx={tx}
                        cy={ty}
                        r="3.6"
                        fill="#0f172a"
                        stroke="#475569"
                        strokeWidth="0.9"
                      />
                      <line
                        x1={tx - 2.2}
                        y1={ty - 2.2}
                        x2={tx + 2.2}
                        y2={ty + 2.2}
                        stroke="#64748b"
                        strokeWidth="1.1"
                        strokeLinecap="round"
                      />
                      <line
                        x1={tx + 2.2}
                        y1={ty - 2.2}
                        x2={tx - 2.2}
                        y2={ty + 2.2}
                        stroke="#64748b"
                        strokeWidth="1.1"
                        strokeLinecap="round"
                      />
                    </g>
                  );
                }

                return (
                  <g key={`tower-${tower.id}`}>
                    <circle
                      cx={tx}
                      cy={ty}
                      r="7.4"
                      fill={isTeam1 ? 'rgba(56,189,248,0.2)' : 'rgba(244,63,94,0.22)'}
                    />
                    {isHot && (
                      <circle
                        cx={tx}
                        cy={ty}
                        r="8.8"
                        fill="rgba(244,63,94,0.2)"
                        stroke="#ffffff"
                        strokeWidth="1.5"
                        className="animate-pulse"
                      />
                    )}
                    {/* Chess-Rook Turret Silhouette */}
                    <g transform={`translate(${tx.toFixed(1)}, ${ty.toFixed(1)})`}>
                      <path
                        d="M -4 -5.4 L -2 -5.4 L -2 -3.9 L -0.9 -3.9 L -0.9 -5.4 L 0.9 -5.4 L 0.9 -3.9 L 2 -3.9 L 2 -5.4 L 4 -5.4 L 4 -2.2 L 2.9 -1.1 L 3.1 3.3 L 4.5 3.3 L 4.5 5.2 L -4.5 5.2 L -4.5 3.3 L -3.1 3.3 L -2.9 -1.1 L -4 -2.2 Z"
                        fill={isTeam1 ? '#38bdf8' : '#fb7185'}
                        stroke={isHot ? '#ffffff' : isTeam1 ? '#082f49' : '#4c0519'}
                        strokeWidth="1"
                        strokeLinejoin="round"
                      />
                      <rect
                        x="-1.1"
                        y="-1.3"
                        width="2.2"
                        height="3.2"
                        rx="0.8"
                        fill={isTeam1 ? '#e0f2fe' : '#ffe4e6'}
                      />
                    </g>
                    {hpPct < 0.99 && (
                      <g>
                        <rect
                          x={tx - 5.2}
                          y={ty + 6.2}
                          width="10.4"
                          height="2"
                          rx="0.8"
                          fill="#060c18"
                        />
                        <rect
                          x={tx - 5.2}
                          y={ty + 6.2}
                          width={(10.4 * hpPct).toFixed(1)}
                          height="2"
                          rx="0.8"
                          fill={isTeam1 ? '#38bdf8' : '#fb7185'}
                        />
                      </g>
                    )}
                  </g>
                );
              })}
            </g>

            {/* 8. 2 Main Crystal Nexuses (SW Ally Blue Fortress / NE Enemy Red Fortress) */}
            <g data-testid="moba-radar-nexuses">
              {(nexusTowers.length > 0
                ? nexusTowers
                : [
                    {
                      id: 'nexus-1',
                      team: 1 as const,
                      tier: 'nexus' as const,
                      x: tactical.team1Base.x,
                      z: tactical.team1Base.z,
                      hp: tactical.team1Base.hp,
                      maxHp: tactical.team1Base.maxHp,
                      alive: tactical.team1Base.hp > 0,
                      underAttack: tactical.team1Base.underAttack,
                      targetingHero: false,
                    },
                    {
                      id: 'nexus-2',
                      team: 2 as const,
                      tier: 'nexus' as const,
                      x: tactical.team2Base.x,
                      z: tactical.team2Base.z,
                      hp: tactical.team2Base.hp,
                      maxHp: tactical.team2Base.maxHp,
                      alive: tactical.team2Base.hp > 0,
                      underAttack: tactical.team2Base.underAttack,
                      targetingHero: false,
                    },
                  ]
              ).map((nexus) => {
                const nx = mapX(nexus.x);
                const ny = mapY(nexus.z);
                const isTeam1 = nexus.team === 1;
                const isHot = Boolean(nexus.alive && (nexus.underAttack || nexus.targetingHero));

                if (!nexus.alive) {
                  return (
                    <g key={`nexus-${nexus.id}`} opacity="0.6">
                      <polygon
                        points={buildHexPoints(nx, ny, 8.2)}
                        fill="#0f172a"
                        stroke="#475569"
                        strokeWidth="1.2"
                      />
                    </g>
                  );
                }

                return (
                  <g key={`nexus-${nexus.id}`}>
                    {isTeam1 && tactical.team1InFountain && (
                      <circle
                        cx={nx}
                        cy={ny}
                        r="13.2"
                        fill="rgba(16,185,129,0.22)"
                        stroke="#34d399"
                        strokeWidth="1.4"
                        className="animate-pulse"
                      />
                    )}
                    {isHot && (
                      <circle
                        cx={nx}
                        cy={ny}
                        r="12.5"
                        fill="rgba(244,63,94,0.26)"
                        stroke={isTeam1 ? '#ffffff' : '#fbbf24'}
                        strokeWidth="1.8"
                        className="animate-pulse"
                      />
                    )}
                    <polygon
                      points={buildHexPoints(nx, ny, 9.2)}
                      fill={isTeam1 ? '#0284c7' : '#e11d48'}
                      stroke={isHot ? '#ffffff' : isTeam1 ? '#bae6fd' : '#fecdd3'}
                      strokeWidth="1.6"
                    />
                    <polygon
                      points={`${nx},${ny - 5.2} ${nx + 5.2},${ny} ${nx},${ny + 5.2} ${nx - 5.2},${ny}`}
                      fill={isTeam1 ? '#e0f2fe' : '#ffe4e6'}
                    />
                    <circle cx={nx} cy={ny} r="2.1" fill={isTeam1 ? '#38bdf8' : '#f43f5e'} />
                  </g>
                );
              })}
            </g>

            {/* 9. Live Moving Minion Wave Dots across all 3 Lanes */}
            <g data-testid="moba-radar-minions">
              {mobaMinions.map((m) => {
                const mx = mapX(m.x);
                const my = mapY(m.z);
                const isSiege = m.kind === 'siege';
                const isTeam1 = m.team === 1;
                return (
                  <circle
                    key={`minion-${m.id}`}
                    cx={mx}
                    cy={my}
                    r={isSiege ? 2.5 : 1.75}
                    fill={
                      isTeam1
                        ? isSiege
                          ? '#38bdf8'
                          : '#67e8f9'
                        : isSiege
                          ? '#f43f5e'
                          : '#fda4af'
                    }
                    stroke={isSiege ? '#fde047' : '#060c18'}
                    strokeWidth={isSiege ? '1' : '0.5'}
                  />
                );
              })}
            </g>

            {/* 10. Crisp White Rectangular 3D Camera Viewport Box */}
            <g data-testid="moba-camera-viewport-box">
              <rect
                x={camCx - 20}
                y={camCy - 14}
                width="40"
                height="28"
                rx="2"
                fill={isPeeking ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.03)'}
                stroke="#ffffff"
                strokeOpacity={isPeeking ? 0.96 : 0.42}
                strokeWidth={isPeeking ? '1.8' : '1.1'}
              />
              {isPeeking && (
                <>
                  <line
                    x1={camCx - 3.5}
                    y1={camCy}
                    x2={camCx + 3.5}
                    y2={camCy}
                    stroke="#67e8f9"
                    strokeWidth="1.2"
                  />
                  <line
                    x1={camCx}
                    y1={camCy - 3.5}
                    x2={camCx}
                    y2={camCy + 3.5}
                    stroke="#67e8f9"
                    strokeWidth="1.2"
                  />
                </>
              )}
            </g>
          </svg>

          {/* ALL 10 LIVE 5VS5 HERO PORTRAIT TOKENS (Circular Portrait + Green/Red Ring + Level Badge + Yaw Arrow) */}
          <div
            data-testid="moba-radar-heroes"
            className="absolute inset-0 pointer-events-none"
          >
            {heroTokens.map((hero) => {
              const hxPct = (mapX(hero.x) / S) * 100;
              const hyPct = (mapY(hero.z) / S) * 100;
              const arrowDeg = (Math.atan2(Math.cos(hero.yaw), Math.sin(hero.yaw)) * 180) / Math.PI;
              const isAlly = hero.team === 1;
              const isSelf = hero.isPlayer;
              const sizePx = expanded ? (isSelf ? 30 : 26) : isSelf ? 25 : 21;
              const portraitSrc = getCharacterPortraitSrc(hero.characterId);
              const hpPct = Math.max(0, Math.min(100, Math.round(hero.hpRatio * 100)));

              return (
                <div
                  key={`hero-${hero.slotKey}`}
                  data-testid={isSelf ? 'moba-hero-token-player' : `moba-hero-token-${hero.slotKey}`}
                  style={{
                    left: `${hxPct.toFixed(2)}%`,
                    top: `${hyPct.toFixed(2)}%`,
                    width: `${sizePx}px`,
                    height: `${sizePx}px`,
                    zIndex: isSelf ? 15 : isAlly ? 12 : 10,
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                >
                  {/* Directional Arrow Pointer orbiting the hero portrait rim */}
                  <div
                    style={{ transform: `rotate(${arrowDeg.toFixed(1)}deg)` }}
                    className="absolute inset-[-5px] flex items-center justify-end"
                  >
                    <span
                      className="block w-0 h-0 border-y-[4px] border-y-transparent border-l-[6px]"
                      style={{
                        borderLeftColor: isSelf
                          ? '#fde047'
                          : isAlly
                            ? '#4ade80'
                            : '#fb7185',
                      }}
                    />
                  </div>

                  {/* Circular Hero Portrait Avatar with Green / White-Gold / Crimson Ring */}
                  <div
                    className={`relative w-full h-full rounded-full overflow-hidden bg-[#060c18] border-2 ${
                      isSelf
                        ? 'border-amber-300 ring-[1.5px] ring-white shadow-[0_0_10px_rgba(253,224,71,0.9)]'
                        : isAlly
                          ? 'border-emerald-400 shadow-[0_0_8px_rgba(74,222,128,0.85)]'
                          : 'border-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.85)]'
                    }`}
                  >
                    <img
                      src={portraitSrc}
                      alt={hero.name}
                      draggable={false}
                      className={`w-full h-full object-cover object-[50%_15%] ${
                        hero.inBush && isAlly ? 'opacity-80' : ''
                      }`}
                    />
                    {hpPct < 99 && (
                      <div className="absolute inset-x-0 bottom-0 h-[3px] bg-[#060c18]/90">
                        <div
                          className={`h-full ${isAlly ? 'bg-emerald-400' : 'bg-rose-500'}`}
                          style={{ width: `${hpPct}%` }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Miniature Level Badge (e.g. 15) right next to the portrait */}
                  <span
                    className={`absolute -bottom-1 -right-1.5 min-w-[13px] h-[13px] px-[2.5px] rounded-full bg-[#060c18] border text-[7.5px] font-mono-num font-black leading-none flex items-center justify-center tabular-nums ${
                      isSelf
                        ? 'border-amber-300 text-amber-200'
                        : isAlly
                          ? 'border-emerald-400 text-emerald-200'
                          : 'border-rose-400 text-rose-200'
                    }`}
                  >
                    {Math.max(1, Math.round(hero.level || 1))}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Top-Left Live Status Watermark */}
          <div
            className={`absolute top-1 left-1.5 z-20 pointer-events-none flex items-center gap-1 rounded px-1.5 py-[2px] text-[7.5px] font-mono-num font-black uppercase tracking-wider leading-none ${
              isPeeking
                ? 'bg-[#052336] border border-cyan-300/80 text-cyan-200'
                : 'bg-[#060c18]/85 border border-slate-700/80 text-cyan-200/95'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isPeeking ? 'bg-cyan-300 animate-pulse' : 'bg-emerald-400'
              }`}
            />
            <span>
              {isPeeking
                ? isEn
                  ? '3D PEEK'
                  : 'SOI 3D'
                : isEn
                  ? '3V3 MOBA'
                  : '3V3 ĐẠI CHIẾN'}
            </span>
          </div>

          {/* Top-Right Expand / Collapse Toggle Button (186px <-> 260px) */}
          <button
            type="button"
            data-testid="moba-minimap-expand-btn"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              setExpanded((prev) => !prev);
            }}
            aria-label={expanded ? (isEn ? 'Collapse Minimap' : 'Thu nhỏ bản đồ') : isEn ? 'Expand Minimap' : 'Phóng to bản đồ'}
            title={expanded ? (isEn ? 'Collapse Map' : 'Thu nhỏ bản đồ') : isEn ? 'Expand Map (260px)' : 'Phóng to bản đồ (260px)'}
            className="absolute top-1 right-1 z-20 w-5 h-5 rounded-md bg-[#060c18] border border-amber-400/70 text-amber-200 hover:bg-amber-400 hover:text-stone-950 text-[11px] font-black leading-none flex items-center justify-center cursor-pointer shadow-md"
          >
            {expanded ? '⤡' : '⤢'}
          </button>

          {/* 1-Click Return-to-Hero Button while Peeking in 3D */}
          {isPeeking && (
            <button
              type="button"
              data-testid="moba-camera-return-btn"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                handleReturnToHero();
              }}
              className="absolute bottom-1.5 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1 rounded-full bg-[#06182c] border border-cyan-300 px-2.5 py-[3px] text-[9px] font-black text-cyan-100 hover:bg-cyan-400 hover:text-stone-950 shadow-[0_0_14px_rgba(34,211,238,0.7)] whitespace-nowrap cursor-pointer"
            >
              <span>{isEn ? '📍 Hero' : '📍 Về Tướng'}</span>
            </button>
          )}
        </div>

        {/* Micro Skill Mastery Strip directly underneath the Square Mini-Map */}
        <div
          className={`tt-grade ${panelWidthClass} rounded-lg bg-[#060c18]/96 border border-amber-400/45 px-2 py-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.8)]`}
        >
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="inline-flex items-center gap-1 text-[8.5px] font-impact uppercase tracking-wider text-amber-200 leading-none">
              <Shield className="w-2.5 h-2.5 text-amber-300 shrink-0" />
              <span>{isEn ? 'OUTPLAY GRADE' : 'ĐIỂM KỸ NĂNG'}</span>
            </span>
            <span
              className={`px-1.5 py-[1px] rounded border font-impact text-[10px] font-black leading-none tracking-wider ${gradeToneClass}`}
            >
              {grade}
            </span>
          </div>

          <div className="flex flex-col gap-0.5 text-[8.5px] font-mono-num font-bold text-slate-200 leading-tight tabular-nums">
            <div className="flex items-center justify-between gap-1.5 pb-0.5 mb-0.5 border-b border-slate-800/80">
              <span
                className="inline-flex items-center gap-1 whitespace-nowrap"
                title={isEn ? 'Kills / Deaths / Assists' : 'Hạ Gục / Bị Hạ / Hỗ Trợ'}
              >
                <span className="text-amber-300">K/D/A</span>
                <strong className="text-white">
                  {p1Kills}/{p1Deaths}/{p1Assists}
                </strong>
              </span>
              <span
                className="inline-flex items-center gap-1 whitespace-nowrap"
                title={isEn ? 'Enemy Towers Destroyed' : 'Trụ Địch Đã Phá'}
              >
                <span className="text-orange-300">{isEn ? '🏰Twr' : '🏰Trụ'}</span>
                <strong className="text-white">{p1TowersDestroyed}</strong>
              </span>
            </div>
            <div className="flex items-center justify-between gap-1.5">
              <span
                className="inline-flex items-center gap-1 whitespace-nowrap"
                title={isEn ? 'Perfect Guards' : 'Phản Đòn Hoàn Hảo (Perfect Guard)'}
              >
                <span className="text-cyan-300">🛡️PG</span>
                <strong className="text-white">{tactical.skillMetrics.perfectGuards}</strong>
              </span>
              <span
                className="inline-flex items-center gap-1 whitespace-nowrap"
                title={isEn ? 'Observation Haki Dodges' : 'Né Haki Quan Sát'}
              >
                <span className="text-fuchsia-300">{isEn ? '👁️Dodge' : '👁️Né'}</span>
                <strong className="text-white">{tactical.skillMetrics.observationDodges}</strong>
              </span>
            </div>
            <div className="flex items-center justify-between gap-1.5">
              <span
                className="inline-flex items-center gap-1 whitespace-nowrap"
                title={isEn ? 'Minions Slain' : 'Lính Đã Hạ'}
              >
                <span className="text-amber-300">{isEn ? '⚔️CS' : '⚔️Lính'}</span>
                <strong className="text-white">{minionKills}</strong>
              </span>
              <span
                className="inline-flex items-center gap-1 whitespace-nowrap"
                title={isEn ? 'Stronghold Siege Damage' : 'Sát Thương Công Thành'}
              >
                <span className="text-orange-300">{isEn ? '🏰Siege' : '🏰Công Thành'}</span>
                <strong className="text-white">
                  {formatCompactSiege(tactical.skillMetrics.siegeDamage)}
                </strong>
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Non-MOBA 2v2 Treasure Rush / 3-Node Domination Radar
  const W = 156;
  const H = 104;
  const padX = 16;
  const padY = 14;

  const mapX = (x: number) => {
    const norm = Math.max(-1, Math.min(1, x / radius));
    return padX + ((norm + 1) / 2) * (W - padX * 2);
  };
  const mapY = (z: number) => {
    const norm = Math.max(-1, Math.min(1, z / radius));
    return padY + ((norm + 1) / 2) * (H - padY * 2);
  };

  const b1x = mapX(tactical.team1Base.x);
  const b1y = mapY(tactical.team1Base.z);
  const b2x = mapX(tactical.team2Base.x);
  const b2y = mapY(tactical.team2Base.z);
  const p1x = mapX(tactical.p1Pos.x);
  const p1y = mapY(tactical.p1Pos.z);
  const p2x = mapX(tactical.p2Pos.x);
  const p2y = mapY(tactical.p2Pos.z);

  return (
    <div
      data-testid="tactical-minimap-radar"
      className={`tt-radar ${touch ? 'tt-touch' : ''} fixed right-3 bottom-[106px] lg:bottom-3 z-20 pointer-events-none flex flex-col items-end gap-1 [@media(max-width:1220px)]:origin-bottom-right [@media(max-width:1220px)]:scale-[0.84] [@media(max-height:700px)]:origin-bottom-right [@media(max-height:700px)]:scale-[0.8]`}
    >
      {/* Nautical Grand Line Tactical Radar Canvas */}
      <div className="relative w-[156px] h-[104px] rounded-xl bg-[#060c18] border border-cyan-400/55 shadow-[0_10px_28px_rgba(0,0,0,0.85)] overflow-hidden">
        <svg
          width={W}
          height={H}
          viewBox={`0 0 ${W} ${H}`}
          className="block w-full h-full"
          aria-label={isEn ? 'Tactical Battlefield Radar' : 'Radar Chiến Trường Chiến Thuật'}
        >
          {/* Subtle Grand Line Arena Perimeter & Grid */}
          <ellipse
            cx={W / 2}
            cy={H / 2}
            rx={W / 2 - 10}
            ry={H / 2 - 9}
            fill="#081224"
            stroke="rgba(56,189,248,0.28)"
            strokeWidth="1"
          />
          <ellipse
            cx={W / 2}
            cy={H / 2}
            rx={38}
            ry={24}
            fill="none"
            stroke="rgba(251,191,36,0.18)"
            strokeWidth="0.9"
            strokeDasharray="3 3"
          />
          <line
            x1={10}
            y1={H / 2}
            x2={W - 10}
            y2={H / 2}
            stroke="rgba(148,163,184,0.14)"
            strokeWidth="0.8"
            strokeDasharray="2 3"
          />
          <line
            x1={W / 2}
            y1={8}
            x2={W / 2}
            y2={H - 8}
            stroke="rgba(148,163,184,0.14)"
            strokeWidth="0.8"
            strokeDasharray="2 3"
          />

          {/* 3 Tactical Lane Lines connecting Bases through A, B, C */}
          {tactical.objectives.map((obj) => {
            const ox = mapX(obj.x);
            const oy = mapY(obj.z);
            return (
              <g key={`lane-${obj.id}`}>
                <line
                  x1={b1x}
                  y1={b1y}
                  x2={ox}
                  y2={oy}
                  stroke="rgba(34,211,238,0.22)"
                  strokeWidth="1"
                />
                <line
                  x1={ox}
                  y1={oy}
                  x2={b2x}
                  y2={b2y}
                  stroke="rgba(251,113,133,0.22)"
                  strokeWidth="1"
                />
              </g>
            );
          })}

          {/* West Cyan Fortress Diamond (NHÀ TA) */}
          <g>
            {tactical.team1InFountain && (
              <circle
                cx={b1x}
                cy={b1y}
                r="11"
                fill="rgba(16,185,129,0.18)"
                stroke="#34d399"
                strokeWidth="1.4"
                className="animate-pulse"
              />
            )}
            {tactical.team1Base.underAttack && (
              <circle
                cx={b1x}
                cy={b1y}
                r="10"
                fill="none"
                stroke="#f43f5e"
                strokeWidth="1.6"
                className="animate-pulse"
              />
            )}
            <polygon
              points={`${b1x},${b1y - 6.5} ${b1x + 6.5},${b1y} ${b1x},${b1y + 6.5} ${b1x - 6.5},${b1y}`}
              fill="#06b6d4"
              stroke="#fef08a"
              strokeWidth="1.3"
            />
            <circle cx={b1x} cy={b1y} r="1.8" fill="#ffffff" />
            <text
              x={Math.max(18, b1x)}
              y={Math.min(H - 4, b1y + 15)}
              textAnchor="middle"
              fill="#67e8f9"
              fontSize="6.5"
              fontWeight="800"
              fontFamily="monospace"
            >
              {isEn ? 'ALLY' : 'NHÀ TA'}
            </text>
          </g>

          {/* East Crimson Fortress Diamond (NHÀ ĐỊCH) */}
          <g>
            {tactical.team2Base.underAttack && (
              <circle
                cx={b2x}
                cy={b2y}
                r="11"
                fill="rgba(251,191,36,0.22)"
                stroke="#fbbf24"
                strokeWidth="1.6"
                className="animate-pulse"
              />
            )}
            <polygon
              points={`${b2x},${b2y - 6.5} ${b2x + 6.5},${b2y} ${b2x},${b2y + 6.5} ${b2x - 6.5},${b2y}`}
              fill="#e11d48"
              stroke="#fda4af"
              strokeWidth="1.3"
            />
            <circle cx={b2x} cy={b2y} r="1.8" fill="#ffe4e6" />
            <text
              x={Math.min(W - 20, b2x)}
              y={Math.min(H - 4, b2y + 15)}
              textAnchor="middle"
              fill="#fda4af"
              fontSize="6.5"
              fontWeight="800"
              fontFamily="monospace"
            >
              {isEn ? 'ENEMY' : 'NHÀ ĐỊCH'}
            </text>
          </g>

          {/* 3 Mid-Map Objective Nodes (A, B, C) */}
          {tactical.objectives.map((obj) => {
            const ox = mapX(obj.x);
            const oy = mapY(obj.z);
            const fillColor = obj.contested
              ? '#c026d3'
              : obj.ownerTeam === 1
                ? '#0891b2'
                : obj.ownerTeam === 2
                  ? '#be123c'
                  : '#b45309';
            const strokeColor = obj.contested
              ? '#f5d0fe'
              : obj.ownerTeam === 1
                ? '#67e8f9'
                : obj.ownerTeam === 2
                  ? '#fda4af'
                  : '#fde68a';
            return (
              <g key={`radar-node-${obj.id}`} className={obj.contested ? 'animate-pulse' : undefined}>
                {obj.contested && (
                  <circle
                    cx={ox}
                    cy={oy}
                    r="9.5"
                    fill="none"
                    stroke="#e879f9"
                    strokeWidth="1.2"
                  />
                )}
                <circle
                  cx={ox}
                  cy={oy}
                  r="6"
                  fill={fillColor}
                  stroke={strokeColor}
                  strokeWidth="1.2"
                />
                <text
                  x={ox}
                  y={oy + 2.5}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="7"
                  fontWeight="900"
                  fontFamily="sans-serif"
                >
                  {obj.id}
                </text>
              </g>
            );
          })}

          {/* Enemy Hero Live Dot (ĐỊCH) */}
          <g>
            <circle cx={p2x} cy={p2y} r="6.5" fill="rgba(244,63,94,0.28)" />
            <circle cx={p2x} cy={p2y} r="3.6" fill="#f43f5e" stroke="#fff1f2" strokeWidth="1.2" />
            <text
              x={p2x}
              y={Math.max(9, p2y - 6)}
              textAnchor="middle"
              fill="#fda4af"
              fontSize="6.2"
              fontWeight="800"
              fontFamily="sans-serif"
            >
              {isEn ? 'FOE' : 'ĐỊCH'}
            </text>
          </g>

          {/* Player Hero Live Dot (BẠN) */}
          <g>
            {tactical.p1InBush && (
              <circle
                cx={p1x}
                cy={p1y}
                r="10.4"
                fill="rgba(16,185,129,0.2)"
                stroke="#34d399"
                strokeWidth="1.5"
                strokeDasharray="2.5 1.5"
                className="animate-pulse"
              />
            )}
            <circle
              cx={p1x}
              cy={p1y}
              r="7.8"
              fill={tactical.p1InBush ? 'rgba(16,185,129,0.32)' : 'rgba(34,211,238,0.28)'}
              stroke={tactical.p1InBush ? '#6ee7b7' : '#fde047'}
              strokeWidth="1"
              className="animate-pulse"
            />
            <circle
              cx={p1x}
              cy={p1y}
              r="3.8"
              fill="#22d3ee"
              stroke={tactical.p1InBush ? '#a7f3d0' : '#fef08a'}
              strokeWidth="1.4"
            />
            <text
              x={p1x}
              y={Math.max(9, p1y - 6.8)}
              textAnchor="middle"
              fill={tactical.p1InBush ? '#a7f3d0' : '#fef08a'}
              fontSize="6.5"
              fontWeight="900"
              fontFamily="sans-serif"
            >
              {isEn ? 'YOU' : 'BẠN'}
            </text>
          </g>
        </svg>

        {/* Subtle Top-Left Mode Watermark */}
        <div className="absolute top-1 left-1.5 flex items-center gap-1 text-[7.5px] font-mono-num font-bold uppercase tracking-wider text-cyan-200/90 leading-none">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          <span>{getLocalizedFightText(tactical.modeLabel || 'RADAR', isEn ? 'en' : 'vi')}</span>
        </div>
      </div>

      {/* Micro Skill Mastery Strip directly underneath the Radar */}
      <div className="tt-score w-[156px] rounded-lg bg-[#060c18]/96 border border-amber-400/45 px-2 py-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.8)]">
        <div className="flex items-center justify-between gap-1 mb-1">
          <span className="inline-flex items-center gap-1 text-[8.5px] font-impact uppercase tracking-wider text-amber-200 leading-none">
            <Shield className="w-2.5 h-2.5 text-amber-300 shrink-0" />
            <span>{isEn ? 'OUTPLAY GRADE' : 'ĐIỂM KỸ NĂNG'}</span>
          </span>
          <span
            className={`px-1.5 py-[1px] rounded border font-impact text-[10px] font-black leading-none tracking-wider ${gradeToneClass}`}
          >
            {grade}
          </span>
        </div>

        <div className="flex flex-col gap-0.5 text-[8.5px] font-mono-num font-bold text-slate-200 leading-tight tabular-nums">
          {Boolean(mobaStats) && (
            <div className="flex items-center justify-between gap-1.5 pb-0.5 mb-0.5 border-b border-slate-800/80">
              <span
                className="inline-flex items-center gap-1 whitespace-nowrap"
                title={isEn ? 'Kills / Deaths / Assists' : 'Hạ Gục / Bị Hạ / Hỗ Trợ'}
              >
                <span className="text-amber-300">K/D/A</span>
                <strong className="text-white">
                  {p1Kills}/{p1Deaths}/{p1Assists}
                </strong>
              </span>
              <span
                className="inline-flex items-center gap-1 whitespace-nowrap"
                title={isEn ? 'Enemy Towers Destroyed' : 'Trụ Địch Đã Phá'}
              >
                <span className="text-orange-300">{isEn ? '🏰Twr' : '🏰Trụ'}</span>
                <strong className="text-white">{p1TowersDestroyed}</strong>
              </span>
            </div>
          )}
          <div className="flex items-center justify-between gap-1.5">
            <span
              className="inline-flex items-center gap-1 whitespace-nowrap"
              title={isEn ? 'Perfect Guards' : 'Phản Đòn Hoàn Hảo (Perfect Guard)'}
            >
              <span className="text-cyan-300">🛡️PG</span>
              <strong className="text-white">{tactical.skillMetrics.perfectGuards}</strong>
            </span>
            <span
              className="inline-flex items-center gap-1 whitespace-nowrap"
              title={isEn ? 'Observation Haki Dodges' : 'Né Haki Quan Sát'}
            >
              <span className="text-fuchsia-300">{isEn ? '👁️Dodge' : '👁️Né'}</span>
              <strong className="text-white">{tactical.skillMetrics.observationDodges}</strong>
            </span>
          </div>
          <div className="flex items-center justify-between gap-1.5">
            <span
              className="inline-flex items-center gap-1 whitespace-nowrap"
              title={isEn ? 'Objectives Captured' : 'Chiếm Đài A·B·C'}
            >
              <span className="text-amber-300">{isEn ? '🚩Node' : '🚩Đài'}</span>
              <strong className="text-white">{tactical.skillMetrics.objectiveCaptures}</strong>
            </span>
            <span
              className="inline-flex items-center gap-1 whitespace-nowrap"
              title={isEn ? 'Stronghold Siege Damage' : 'Sát Thương Công Thành'}
            >
              <span className="text-orange-300">{isEn ? '🏰Siege' : '🏰Công Thành'}</span>
              <strong className="text-white">
                {formatCompactSiege(tactical.skillMetrics.siegeDamage)}
              </strong>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});

function resolveHudShipArtworkPath(shipId: string): string {
  const entry = isValidShipId(shipId)
    ? (SHIPS_CATALOG[shipId] as (ShipCatalogEntry & { imagePath?: string }) | undefined)
    : undefined;
  if (entry?.imagePath) return entry.imagePath;
  return `/assets/ships/${shipId.startsWith('ship_') ? shipId : `ship_${shipId}`}.jpg`;
}

const TRAINING_STAGE_LIST: readonly StageId[] = Array.from(
  new Set<StageId>([...STAGE_ORDER, 'elbaf_yggdrasil', 'skypiea_shandora'])
);

const COMBO_TECHNIQUE_MAP = new Map(COMBO_TECHNIQUE_CATALOG.map((c) => [c.id, c]));

const STAGE_VISUAL_META: Record<
  StageId,
  {
    shortName: string;
    arcPill: string;
    arcPillEn: string;
    subtitleEn: string;
    artworkPath: string;
    gradient: string;
    accent: string;
  }
> = {
  onigashima: {
    shortName: 'Onigashima',
    arcPill: 'Wano · Đảo Quỷ',
    arcPillEn: 'Wano · Skull Dome',
    subtitleEn: 'Full Blood Moon · Giant Skull Dome & Haki Storm',
    artworkPath: '/assets/maps/map_onigashima.jpg',
    gradient: 'from-purple-950 via-fuchsia-900/80 to-slate-950',
    accent: '#c084fc',
  },
  marineford: {
    shortName: 'Marineford',
    arcPill: 'Tổng Bộ Hải Quân',
    arcPillEn: 'Navy HQ Plaza',
    subtitleEn: 'Blazing Sunset · Naval Cannons & Frozen Tsunami',
    artworkPath: '/assets/maps/map_marineford.jpg',
    gradient: 'from-orange-950 via-red-900/80 to-slate-950',
    accent: '#f97316',
  },
  enies_lobby: {
    shortName: 'Enies Lobby',
    arcPill: 'Tháp Tư Pháp',
    arcPillEn: 'Judicial Island',
    subtitleEn: 'Gates of Justice · Eternal Sun & Bottomless Falls',
    artworkPath: '/assets/maps/map_enies_lobby.jpg',
    gradient: 'from-sky-950 via-blue-900/80 to-slate-950',
    accent: '#38bdf8',
  },
  egghead_island: {
    shortName: 'Egghead',
    arcPill: 'Đảo Tương Lai',
    arcPillEn: 'Future Labophase',
    subtitleEn: 'Cloud Labophase · Vegapunk Dome & Neon Holograms',
    artworkPath: '/assets/maps/map_egghead_island.jpg',
    gradient: 'from-pink-950 via-cyan-900/80 to-slate-950',
    accent: '#f472b6',
  },
  elbaf_yggdrasil: {
    shortName: 'Elbaf',
    arcPill: 'Đại Thụ Yggdrasil',
    arcPillEn: 'Warland Elbaf',
    subtitleEn: 'World Tree Yggdrasil · Bifröst Aurora & Giant Blade',
    artworkPath: '/assets/maps/map_elbaf_yggdrasil.jpg',
    gradient: 'from-lime-950 via-emerald-900/80 to-slate-950',
    accent: '#a3e635',
  },
  skypiea_shandora: {
    shortName: 'Skypiea',
    arcPill: 'Đảo Trời · Shandora',
    arcPillEn: 'Sky Island · Shandora',
    subtitleEn: 'White Sea of Clouds · Giant Jack & Golden Bell',
    artworkPath: '/assets/maps/map_skypiea_shandora.jpg',
    gradient: 'from-yellow-950 via-amber-800/80 to-sky-950',
    accent: '#facc15',
  },
  impel_down: {
    shortName: 'Impel Down',
    arcPill: 'Đại Ngục Ngầm',
    arcPillEn: 'Undersea Prison',
    subtitleEn: 'Crimson Blazing Hell · Seastone Chains & Venom',
    artworkPath: '/assets/maps/map_impel_down.jpg',
    gradient: 'from-red-950 via-rose-900/80 to-stone-950',
    accent: '#ef4444',
  },
  whole_cake_mirror: {
    shortName: 'Whole Cake',
    arcPill: 'Thế Giới Gương',
    arcPillEn: 'Mirror World',
    subtitleEn: 'Brûlée Mirror Dimension · Katakuri vs Luffy Stage',
    artworkPath: '/assets/maps/map_whole_cake_mirror.jpg',
    gradient: 'from-fuchsia-950 via-purple-900/80 to-indigo-950',
    accent: '#e879f9',
  },
  dressrosa: {
    shortName: 'Corrida',
    arcPill: 'Đấu Trường Dressrosa',
    arcPillEn: 'Corrida Colosseum',
    subtitleEn: 'Mediterranean Sun · Colosseum Ring & Fighting Fish',
    artworkPath: '/assets/maps/map_dressrosa.jpg',
    gradient: 'from-amber-950 via-orange-900/80 to-stone-950',
    accent: '#fbbf24',
  },
  grandline: {
    shortName: 'Grand Line',
    arcPill: 'Biển Khơi · Đảo Đá',
    arcPillEn: 'Grand Line Reef',
    subtitleEn: 'Azure Ocean Reef · Pirate Ship & Coastal Falls',
    artworkPath: '/assets/maps/map_grandline.jpg',
    gradient: 'from-cyan-950 via-teal-900/80 to-slate-950',
    accent: '#38bdf8',
  },
  shibuya_neo: {
    shortName: 'Neo-Tokyo',
    arcPill: 'Jump Force · Neon',
    arcPillEn: 'Neo-Tokyo Nexus',
    subtitleEn: 'Night Crossing · Neon Billboards & Dimensional Rift',
    artworkPath: '/assets/maps/map_shibuya_neo.jpg',
    gradient: 'from-cyan-950 via-indigo-900/80 to-slate-950',
    accent: '#22d3ee',
  },
};

function getHudPingToneClass(pingMs: number): string {
  if (pingMs <= 35) return 'text-emerald-400';
  if (pingMs <= 85) return 'text-amber-300';
  return 'text-rose-400';
}

function getHudFpsToneClass(fps: number): string {
  if (fps >= 50) return 'text-emerald-300';
  if (fps >= 30) return 'text-amber-300';
  return 'text-rose-400';
}

interface CombatHUDProps {
  hud: HudSnapshot;
  onTransformP1: (tier: number) => void;
  onTriggerAwakenP1: () => void;
  onCallAssistP1: () => void;
  onTagSwitchP1: (benchOrder?: 1 | 2) => void;
  onHighSpeedChaseP1: () => void;
  onToggleGear4SubMode: () => void;
  onTriggerSkillP1: (slot: SkillSlot) => void;
  onTriggerHeavyP1?: () => void;
  onTriggerConditionalP1: (id: ConditionalSkillId) => void;
  onTriggerCustomSkillP1?: (skillId: string) => void;
  onSkipCinematic: () => void;
  onQteCommit?: (touch?: boolean) => void;
  onQteDirection?: (dir: 'W' | 'A' | 'S' | 'D') => void;
  onQteDragStart?: () => void;
  onQteDragMove?: (v: number) => void;
  onQteDragEnd?: () => void;
  onQteTimingTap?: () => void;
  onApplyTrainingPreset: (preset: TrainingPresetId) => void;
  onSetTrainingDummyMode: (mode: TrainingDummyMode) => void;
  onSetDummyCharacter: (id: CharacterId) => void;
  onSetDummyForm: (tier: number) => void;
  onSetInfiniteCooldowns: (enabled: boolean) => void;
  onToggleFreeCamera: () => void;
  onResetTraining: () => void;
  onSetStage: (stage: StageId) => void;
  onSetWeather: (weather: WeatherId) => void;
  onUploadVrm: (file: File) => void;
  onOpenMoveList: () => void;
  onOpenSettings?: () => void;
  onPause: () => void;
  onToggleMute: () => void;
  onToggleVideoRecord?: () => void;
  onFireFlagshipP1?: () => void;
  onTriggerTeamUltimateP1?: () => void;
  onPeekMobaMap?: (target: { x: number; z: number } | null) => void;
  onMobaMinimapPeek?: (target: { x: number; z: number } | null) => void;
  onMobaPing?: (pingType: MobaPingType, x: number, z: number) => void;
  /** Sends a line to the own team in a 5v5. */
  onTeamChat?: (text: string) => void;
  onMobaRecall?: (cancel?: boolean) => void;
  onMobaSurrender?: (vote: 'yes' | 'no') => void;
  onMobaShopBuy?: (itemId: string, sellSlotIndex?: number) => void;
  onOpenMobaShop?: () => void;
  onMobaAllyUnion?: () => void;
  onMobaCastSummoner?: () => void;
  onMobaSelectSummoner?: (spellId: MobaSummonerSpellId) => void;
  onMobaCameraAction?: (
    action:
      | 'toggle_lock'
      | 'toggle_follow_heading'
      | 'reset'
      | 'rotate_left'
      | 'rotate_right'
      | 'tilt_up'
      | 'tilt_down'
      | 'zoom_in'
      | 'zoom_out'
      | 'set_zoom',
    value?: number
  ) => void;
  onVirtualJoystick?: (dx: number, dz: number) => void;
  /** Lets the 5v5 show an on-screen joystick and buttons on touch screens. */
  touchControls?: TouchControls;
  onTriggerRelayTagV?: (requestIndex?: 0 | 1) => void;
  onDeclineRelayTag?: (requestIndex?: 0 | 1) => void;
  /** Phòng hướng dẫn: gọi sau khi học xong để vào trận đấu với bot dễ. */
}

/** Jungle tool stack counter: Công → attack, Thủ → HP/armor, Phép → magic power (max 60 stacks). */
function JungleStackMeter({items,stacks,en}:{items?:readonly string[];stacks?:number;en:boolean}){
  const id=items?.find((i)=>MOBA_ITEM_MAP[i]?.category==='JUNGLE');
  if(!id)return null;
  const n=Math.min(MOBA_JUNGLE_MAX_STACKS,stacks??0);
  const per=MOBA_JUNGLE_STACK_BONUS[id]??{};
  const spec=MOBA_ITEM_MAP[id];
  const bonus=per.atk?'+'+n*per.atk+(en?' ATK':' Công'):
    per.hp?'+'+n*per.hp+' HP · +'+Math.round(n*(per.armor??0))+(en?' Armor':' Giáp'):
    '+'+n*(per.skillFlat??0)+(en?' Magic':' Công phép');
  return <div className="trait-meter" data-hot={n>=MOBA_JUNGLE_MAX_STACKS} style={{['--c' as string]:spec.accentHex}}
    title={en?spec.descEn:spec.descVi} role="meter" aria-label={en?spec.nameEn:spec.nameVi}
    aria-valuemin={0} aria-valuemax={MOBA_JUNGLE_MAX_STACKS} aria-valuenow={n}>
    <span className="trait-icon" aria-hidden="true">🌲</span>
    <span className="trait-bar" data-kind="momentum"><b style={{width:(n/MOBA_JUNGLE_MAX_STACKS*100)+'%'}}/></span>
    <span className="trait-name">{n}/{MOBA_JUNGLE_MAX_STACKS}</span>
    <span className="trait-value">{bonus}</span>
  </div>;
}

/** Per-hero basic-attack trait gauge: each trait kind draws its own shape. */
/** Ready Q/E follow-up: the next left/right click becomes the empowered strike. */
function FollowUpBadge({id,v,en}:{id:FighterId;v?:{band:'Q'|'E'|'R';charges:number;sec:number}|null;en:boolean}){
  const spec=v?followUpFor(id,v.band):undefined;
  if(!v||!spec)return null;
  return <div className="trait-meter" data-hot="true" style={{['--c' as string]:'#'+spec.color.toString(16).padStart(6,'0')}}
    title={followGuide(spec,en)} role="status" aria-live="polite">
    <span className="trait-icon" aria-hidden="true">{followKindIcon(spec.kind)}</span>
    <span className="trait-name">{v.band} · {en?spec.en:spec.vi}{v.charges>1?' ×'+v.charges:''}</span>
    <span className="trait-value">{en?'Click':'Click chuột'} · {v.sec.toFixed(1)}s</span>
  </div>;
}

function TraitMeter({id,v,en}:{id:FighterId;v?:TraitView;en:boolean}){
  const spec=HERO_TRAITS[id];
  if(!spec)return null;
  const kind=spec.kind;
  const val=v?.v??0, max=v?.m??(kind==='fury'||kind==='momentum'||kind==='bulwark'?100:spec.n);
  const active=v?.a??0;
  const pips=kind==='nth'||kind==='tide'||kind==='mark'||kind==='overload'||kind==='focus';
  const bar=kind==='fury'||kind==='momentum'||kind==='bulwark';
  const hot=active>0||(kind==='momentum'&&val>=100)||(pips&&kind!=='focus'&&val===max-1&&max>1)||(kind==='focus'&&val>=max);
  let value='';
  if(kind==='spellblade')value=active>0?(en?'EMPOWERED ':'CƯỜNG HÓA ')+active.toFixed(1)+'s':(en?'Cast Q/E':'Dùng Q/E');
  else if(kind==='fury')value=active>0?(en?'FRENZY ':'CUỒNG NỘ ')+active.toFixed(1)+'s':val+'/100';
  else if(kind==='bulwark')value=active>0?(en?'SHIELD ':'KHIÊN ')+active.toFixed(1)+'s':val+'%';
  else if(kind==='momentum')value=val>=100?(en?'READY':'SẴN SÀNG'):val+'%';
  else if(kind==='bloodlust')value='≤+'+spec.pct+'%';
  else if(kind==='focus')value='+'+(val*spec.pct)+'%';
  else value=val+'/'+max;
  return <div className="trait-meter" data-hot={hot} style={{['--c' as string]:spec.color}} title={traitGuide(id,en)}
    role="meter" aria-label={en?spec.en:spec.vi} aria-valuemin={0} aria-valuemax={max} aria-valuenow={val}>
    <span className="trait-icon" aria-hidden="true">{traitIcon(kind)}</span>
    {pips && <span className="trait-pips" data-shape={kind==='mark'||kind==='overload'?'diamond':kind==='focus'?'bar':'round'}>
      {Array.from({length:max},(_,i)=><i key={i} data-lit={i<val}/>)}
    </span>}
    {bar && <span className="trait-bar" data-kind={kind}><b style={{width:Math.min(100,active>0?100:val)+'%'}}/></span>}
    <span className="trait-name">{en?spec.en:spec.vi}</span>
    <span className="trait-value">{value}</span>
  </div>;
}

function PassiveMeter({id,v,en,required}:{required:boolean;id:FighterId;v?:PassiveView|null;en:boolean}){
  const [mode,count,,vi,name]=passives[id];
  const n=v?.stacks??0;
  if (!required && !n && !v?.active && !v?.parry && !v?.drops && !v?.signature && !v?.cooldown) return null;
  const visibleStacks = required || n > 0;
  const ready=count>0 && n===count && !v?.cooldown;
  const color=v?.parry?'#ffd399':v?.active?(v.phased?'#64eeff':mode==='debt'?'#dda6ff':mode==='last'?'#ff839d':'#67f7bf'):
    ready?'#ffd260':'#98bfda';
  const label=v?.parry?'◇ '+v.parry.toFixed(1)+'s':v?.active?
    (v.phased?(en?'EVADE':'NÉ'):mode==='debt'?'−'+v.due:mode==='last'?'≥1 HP':mode==='armor'?'−45%':(en?'BLOCK':'ĐỠ'))+' · '+v.active.toFixed(1)+'s':
    (ready?'✦ '+n+'/'+count+' ':visibleStacks?n+'/'+count+' ':'')+(v?.cooldown?'↻ '+v.cooldown.toFixed(1)+'s':n?v?.remaining.toFixed(1)+'s':'');
  const field=v?.drops;
  const picked=field?.points.filter((_,i)=>field.taken & (1<<i)).length ?? 0;
  const sig=v?.signature;
  const move=signatures[id];
  const hint=signatureGuide(id,en);
  const time = v?.remaining ?? 0;
  const fading = n > 0 && time > 0 && time <= 1.5;
  return <>{!!(visibleStacks || v?.active || v?.parry || field || (count && v?.cooldown)) && <div title={[passiveGuide(id,en,required),dropGuide(id,en),hint].join(' ')}
    className="passive-meter flex items-center gap-1.5 text-[10px] font-bold leading-4"
    data-full={ready} data-fading={fading} style={{color}}>
    {visibleStacks && <span className="passive-gems" key={id} role="meter"
      aria-label={en?name:vi} aria-valuemin={0} aria-valuemax={count} aria-valuenow={n}>
      {Array.from({length:count},(_,i)=><i key={i} data-lit={i<n}/>)}
    </span>}
    {n>0 && <span className="passive-fuse" aria-hidden="true" style={{transform:'scaleX('+Math.min(1,time/6)+')'}}/>}
    <span className="truncate">{v?.parry?(en?'Counter stance':'Thế thủ'):
      field?dropStyles[field.style].names[en?1:0]:required && !ready && !v?.active?chargeHint(id,en):en?name:vi}</span>
    {field && <span className="shrink-0 tabular-nums text-emerald-200">{field.charged
      ? (en?'HIT':'ĐÁNH')+' +'+dropReach(field)+' m · '+field.charged.toFixed(1)+'s'
      : picked+'/'+field.points.length+' · '+field.remaining.toFixed(1)+'s'}</span>}
    <span className="ml-auto shrink-0 tabular-nums">{label}</span>
  </div>}
  {sig && (sig.step>0 || sig.buff) && <div title={hint} className="flex items-center gap-1.5 rounded bg-slate-950/90 px-1.5 text-[10px] font-bold leading-4 text-cyan-100">
    <span className="truncate">{en?move.en:move.vi}</span>
    <span className="ml-auto shrink-0 text-amber-200">{sig.step?routeText(move.route.slice(sig.step),en):
      sig.buff==='shield'?'◈ '+sig.value:sig.buff==='counter'?(en?'Counter':'Đánh trả'):sig.buff==='leech'?'×'+sig.value:
      sig.buff==='pierce'||sig.buff==='execute'?'+'+sig.value+'%':
      sig.buff==='phase'?(en?'Dodge':'Né'):sig.buff==='armor'?'−30%':sig.buff==='last'?'≥1 HP':(en?'Block':'Đỡ')}</span>
    <span className="shrink-0 tabular-nums">{(sig.step?sig.left:sig.time).toFixed(1)}s</span>
  </div>}</>;
}

const RageThreeBarMeter = memo(function RageThreeBarMeter({
  rage,
  isLeft,
  testId,
  isEn,
}: {
  rage: number;
  isLeft: boolean;
  testId: string;
  isEn: boolean;
}) {
  const segments = [0, 1, 2].map((idx) => {
    const segFill = Math.max(0, Math.min(100, rage - idx * 100));
    const isFull = segFill >= 100;
    return { idx, segFill, isFull };
  });

  return (
    <div className="w-full px-1 box-border mt-1">
      <div
        data-testid={testId}
        className={`w-full grid grid-cols-3 gap-1.5 ${isLeft ? '' : '[direction:rtl]'}`}
        aria-label={isEn ? `Rage Meter ${Math.round(rage)} of 300` : `Thanh Nộ ${Math.round(rage)} trên 300`}
      >
        {segments.map(({ idx, segFill, isFull }) => {
          const fillClass =
            idx === 2
              ? 'bg-gradient-to-r from-amber-500 to-yellow-300'
              : idx === 1
                ? 'bg-gradient-to-r from-orange-600 to-amber-400'
                : 'bg-gradient-to-r from-amber-600 to-amber-400';

          const tierTag = idx === 0 ? '1·EX' : idx === 1 ? (isEn ? '2·SUP' : '2·SIÊU') : '3·ULT';

          return (
            <div
              key={idx}
              className={`relative h-3.5 hud-diamond-cut bg-[#070a14]/90 border overflow-hidden ${
                isFull ? 'border-amber-300/85' : 'border-slate-800'
              }`}
            >
              <div
                className={`absolute top-0 bottom-0 ${isLeft ? 'left-0' : 'right-0'} ${fillClass}`}
                style={{ width: `${segFill}%` }}
              />
              {isFull && <div className="absolute inset-0 rage-full-shimmer pointer-events-none" />}
              <span
                className={`[direction:ltr] relative z-10 flex h-full items-center justify-center leading-none py-0 font-mono-num text-[8.5px] font-extrabold tracking-tight ${
                  isFull
                    ? 'text-stone-950'
                    : 'text-slate-200 [text-shadow:0_1px_2px_rgba(0,0,0,0.95)]'
                }`}
              >
                {tierTag}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
});

const HP_PER_LAYER = 1000;

interface HpLayerPaletteEntry {
  gradientLtr: string;
  gradientRtl: string;
  pipHex: string;
  underlayCss: string | null;
  borderClass: string;
  glowShadow: string;
  badgeTextVi: string;
  badgeShortVi: string;
  badgeTextEn: string;
  badgeShortEn: string;
  badgeClass: string;
  bracketOuterClass: string;
  bracketInnerClass: string;
  endCapClass: string;
}

function getHpLayerPalette(layerIndex: number, isLeft: boolean): HpLayerPaletteEntry {
  const dirDeg = isLeft ? '90deg' : '270deg';
  if (layerIndex <= 1) {
    return {
      gradientLtr: 'bg-gradient-to-r from-emerald-500 via-teal-400 to-lime-300',
      gradientRtl: 'bg-gradient-to-l from-emerald-500 via-teal-400 to-lime-300',
      pipHex: '#10b981',
      underlayCss: null,
      borderClass: 'border border-slate-600/80',
      glowShadow: 'none',
      badgeTextVi: 'THANH HP',
      badgeShortVi: 'HP',
      badgeTextEn: 'HP BAR',
      badgeShortEn: 'HP',
      badgeClass: 'bg-slate-950/85 border-emerald-400/75 text-emerald-200',
      bracketOuterClass: 'border-emerald-300/85',
      bracketInnerClass: 'border-teal-400/70',
      endCapClass: 'bg-gradient-to-b from-emerald-300 via-teal-400 to-emerald-600',
    };
  }
  if (layerIndex === 2) {
    return {
      gradientLtr: 'bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-200',
      gradientRtl: 'bg-gradient-to-l from-amber-500 via-yellow-400 to-amber-200',
      pipHex: '#f59e0b',
      // Underlying bar shows Emerald Jade (#10b981) beneath the unfilled portion of Layer 2
      underlayCss: 'linear-gradient(180deg, #34d399 0%, #10b981 55%, #059669 100%)',
      borderClass: 'border border-amber-400/70',
      glowShadow: '0 0 10px rgba(245, 158, 11, 0.28)',
      badgeTextVi: 'THANH HP',
      badgeShortVi: 'THANH HP',
      badgeTextEn: 'HP BARS',
      badgeShortEn: 'HP',
      badgeClass:
        'bg-slate-950/88 border-amber-300/90 text-amber-200 shadow-[0_0_8px_rgba(245,158,11,0.45)]',
      bracketOuterClass: 'border-amber-200/90',
      bracketInnerClass: 'border-amber-500/75',
      endCapClass: 'bg-gradient-to-b from-amber-200 via-yellow-400 to-amber-600',
    };
  }
  if (layerIndex === 3) {
    return {
      gradientLtr: 'bg-gradient-to-r from-rose-600 via-fuchsia-500 to-amber-300',
      gradientRtl: 'bg-gradient-to-l from-rose-600 via-fuchsia-500 to-amber-300',
      pipHex: '#e879f9',
      // Underlying bar shows Golden Solar (#f59e0b) underneath Layer 3
      underlayCss: 'linear-gradient(180deg, #fbbf24 0%, #f59e0b 55%, #d97706 100%)',
      borderClass: 'border-2 border-fuchsia-400/85',
      glowShadow: '0 0 16px rgba(217, 70, 239, 0.44), 0 0 6px rgba(245, 158, 11, 0.35)',
      badgeTextVi: 'GIÁP MÁU BÁ VƯƠNG',
      badgeShortVi: 'BÁ VƯƠNG',
      badgeTextEn: 'CONQUEROR ARMOR',
      badgeShortEn: 'CONQUEROR',
      badgeClass:
        'bg-gradient-to-r from-rose-950/92 via-fuchsia-950/92 to-slate-950/92 border-amber-300/95 text-amber-200 shadow-[0_0_12px_rgba(236,72,153,0.72)]',
      bracketOuterClass: 'border-amber-200/95',
      bracketInnerClass: 'border-fuchsia-400/85',
      endCapClass: 'bg-gradient-to-b from-amber-200 via-fuchsia-400 to-rose-600',
    };
  }
  if (layerIndex === 4) {
    return {
      gradientLtr: 'bg-gradient-to-r from-sky-500 via-cyan-300 to-indigo-400',
      gradientRtl: 'bg-gradient-to-l from-sky-500 via-cyan-300 to-indigo-400',
      pipHex: '#22d3ee',
      // Underlying bar shows Crimson-Violet underneath Layer 4
      underlayCss: `linear-gradient(${dirDeg}, #e11d48 0%, #d946ef 65%, #f59e0b 100%)`,
      borderClass: 'border-2 border-cyan-300/85',
      glowShadow: '0 0 18px rgba(34, 211, 238, 0.48), 0 0 8px rgba(129, 140, 248, 0.35)',
      badgeTextVi: 'THẦN THOẠI',
      badgeShortVi: 'THẦN THOẠI',
      badgeTextEn: 'MYTHIC',
      badgeShortEn: 'MYTHIC',
      badgeClass:
        'bg-slate-950/90 border-cyan-300/95 text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.72)]',
      bracketOuterClass: 'border-cyan-100/95',
      bracketInnerClass: 'border-indigo-400/85',
      endCapClass: 'bg-gradient-to-b from-cyan-100 via-sky-400 to-indigo-500',
    };
  }
  // Layer 5+ (4,001+ HP): Radiant Sun-God Prismatic Gold-White over Cyan
  return {
    gradientLtr: 'bg-gradient-to-r from-amber-300 via-rose-400 to-cyan-200',
    gradientRtl: 'bg-gradient-to-l from-amber-300 via-rose-400 to-cyan-200',
    pipHex: '#fde047',
    underlayCss:
      layerIndex === 5
        ? `linear-gradient(${dirDeg}, #0284c7 0%, #22d3ee 55%, #818cf8 100%)`
        : `linear-gradient(${dirDeg}, #fbbf24 0%, #fb7185 52%, #67e8f9 100%)`,
    borderClass: 'border-2 border-amber-200/90',
    glowShadow: '0 0 20px rgba(253, 224, 71, 0.54), 0 0 10px rgba(34, 211, 238, 0.42)',
    badgeTextVi: 'THÁI DƯƠNG',
    badgeShortVi: 'THÁI DƯƠNG',
    badgeTextEn: 'SUN GOD',
    badgeShortEn: 'SUN GOD',
    badgeClass:
      'bg-gradient-to-r from-amber-950/92 via-rose-950/92 to-cyan-950/92 border-amber-200 text-white shadow-[0_0_14px_rgba(253,224,71,0.78)]',
    bracketOuterClass: 'border-white/95',
    bracketInnerClass: 'border-amber-300/90',
    endCapClass: 'bg-gradient-to-b from-white via-amber-300 to-cyan-300',
  };
}

const MultiLayerAnimeHpBar = memo(function MultiLayerAnimeHpBar({
  f,
  isLeft,
  isEn,
}: {
  f: FighterHudState;
  isLeft: boolean;
  isEn: boolean;
}) {
  const hp = Math.max(0, f.hp);
  const maxHp = Math.max(1, f.maxHp);
  const trailHp = Math.max(hp, f.trailHp ?? hp);
  const peakHp = Math.max(maxHp, hp);

  // Un-upgraded starter fighter (maxHp <= 1250 && hp <= 1000) keeps clean single-layer bar;
  // whenever maxHp > 1250 or hp > 1000, activate the Multi-Layer Stacked HP Bar!
  const isMultiLayer = maxHp > 1250 || hp > HP_PER_LAYER;
  const totalLayers = Math.max(1, Math.ceil(peakHp / HP_PER_LAYER));
  const currentLayerIndex = hp > 0 ? Math.max(1, Math.ceil(hp / HP_PER_LAYER)) : 1;

  let fillInCurrentLayer = 0;
  let trailInCurrentLayer = 0;

  if (!isMultiLayer) {
    // Smooth 1,000-unit continuity if maxHp > 1000 (e.g. 1,200 starter dropping below 1,000),
    // or 0..maxHp when maxHp <= 1,000 so full HP always renders 100% full.
    const singleDenom = maxHp > HP_PER_LAYER ? HP_PER_LAYER : maxHp;
    fillInCurrentLayer =
      hp > 0 ? Math.max(0.8, Math.min(100, (hp / singleDenom) * 100)) : 0;
    trailInCurrentLayer = Math.max(
      fillInCurrentLayer,
      Math.min(100, (trailHp / singleDenom) * 100)
    );
  } else if (hp <= 0) {
    fillInCurrentLayer = 0;
    trailInCurrentLayer = Math.max(0, Math.min(100, (trailHp / HP_PER_LAYER) * 100));
  } else {
    const layerFloor = (currentLayerIndex - 1) * HP_PER_LAYER;
    fillInCurrentLayer = Math.max(
      0.8,
      Math.min(100, ((hp - layerFloor) / HP_PER_LAYER) * 100)
    );
    trailInCurrentLayer = Math.max(
      fillInCurrentLayer,
      Math.min(100, ((trailHp - layerFloor) / HP_PER_LAYER) * 100)
    );
  }

  const activeLayerForStyle = isMultiLayer ? currentLayerIndex : 1;
  const palette = getHpLayerPalette(activeLayerForStyle, isLeft);
  const isArmoredTier = peakHp >= 2000 || currentLayerIndex >= 3;
  const isMythicTier = peakHp > 3000 || currentLayerIndex >= 4;

  const heightClass = isMythicTier
    ? 'h-7 sm:h-8'
    : isArmoredTier
      ? 'h-6.5 sm:h-7.5'
      : isMultiLayer && currentLayerIndex >= 2
        ? 'h-6 sm:h-6.5'
        : 'h-5.5 sm:h-6';

  const borderClass =
    f.desperationReady && currentLayerIndex === 1
      ? 'border border-rose-500/85'
      : palette.borderClass;

  const activeGradientClass = isLeft ? palette.gradientLtr : palette.gradientRtl;
  const showUnderlay = isMultiLayer && hp > HP_PER_LAYER && Boolean(palette.underlayCss);
  const visiblePipCount = Math.min(5, totalLayers);
  const displayHpInt = hp > 0 && hp < 1 ? 1 : Math.round(hp);
  const hasTrailingDamage = trailInCurrentLayer > fillInCurrentLayer + 0.15;

  // Compute exact 35% Awakening & 15% Desperation threshold ticks inside whichever layer owns them
  const awakenHpVal = maxHp * 0.35;
  const despHpVal = maxHp * 0.15;
  const awakenOwningLayer = Math.max(1, Math.ceil(awakenHpVal / HP_PER_LAYER));
  const despOwningLayer = Math.max(1, Math.ceil(despHpVal / HP_PER_LAYER));
  const awakenTickPct = !isMultiLayer
    ? maxHp > HP_PER_LAYER
      ? (awakenHpVal / HP_PER_LAYER) * 100
      : 35
    : currentLayerIndex === awakenOwningLayer
      ? ((awakenHpVal - (awakenOwningLayer - 1) * HP_PER_LAYER) / HP_PER_LAYER) * 100
      : null;
  const despTickPct = !isMultiLayer
    ? maxHp > HP_PER_LAYER
      ? (despHpVal / HP_PER_LAYER) * 100
      : 15
    : currentLayerIndex === despOwningLayer
      ? ((despHpVal - (despOwningLayer - 1) * HP_PER_LAYER) / HP_PER_LAYER) * 100
      : null;

  return (
    <div
      className="relative w-full px-0.5 box-border mt-1.5"
      style={
        palette.glowShadow !== 'none'
          ? { filter: `drop-shadow(0 2px 8px rgba(0, 0, 0, 0.55))` }
          : undefined
      }
    >
      {/* Double Metallic Corner Brackets & Armored Haki End-Caps when crossing 2,000+ HP */}
      {isArmoredTier && (
        <>
          {/* Anchor-side heavy Haki end-cap spine */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-0.5 bottom-0.5 z-20 w-[3px] rounded-full shadow-[0_0_8px_rgba(253,224,71,0.75)] ${
              isLeft ? '-left-[2px]' : '-right-[2px]'
            } ${palette.endCapClass}`}
          />
          {/* Anchor-side outer + inner double metallic corner brackets */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -top-[2px] z-20 w-3.5 h-2.5 border-t-2 ${
              isLeft ? '-left-[2px] border-l-2' : '-right-[2px] border-r-2'
            } ${palette.bracketOuterClass}`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-[1px] z-20 w-2 h-1.5 border-t ${
              isLeft ? 'left-[1px] border-l' : 'right-[1px] border-r'
            } ${palette.bracketInnerClass}`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -bottom-[2px] z-20 w-3.5 h-2.5 border-b-2 ${
              isLeft ? '-left-[2px] border-l-2' : '-right-[2px] border-r-2'
            } ${palette.bracketOuterClass}`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-[1px] z-20 w-2 h-1.5 border-b ${
              isLeft ? 'left-[1px] border-l' : 'right-[1px] border-r'
            } ${palette.bracketInnerClass}`}
          />
          {/* Tapered outer-end top double metallic corner bracket + bottom beveled cap */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -top-[2px] z-20 w-4 h-2.5 border-t-2 ${
              isLeft ? '-right-[1px] border-r-2' : '-left-[1px] border-l-2'
            } ${palette.bracketOuterClass}`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -bottom-[2px] z-20 w-5 h-[2px] ${
              isLeft ? 'right-3.5' : 'left-3.5'
            } border-b-2 ${palette.bracketOuterClass}`}
          />
        </>
      )}

      {/* Skewed Multi-Layer HP Track */}
      <div
        data-testid={isLeft ? 'p1-hp-bar' : 'p2-hp-bar'}
        data-hp-layers={totalLayers}
        data-active-hp-layer={hp > 0 ? currentLayerIndex : 0}
        role="progressbar"
        aria-label={`${f.name} HP ${displayHpInt} / ${Math.round(maxHp)}`}
        aria-valuenow={displayHpInt}
        aria-valuemin={0}
        aria-valuemax={Math.round(maxHp)}
        className={`relative w-full ${heightClass} bg-[#070b15] ${borderClass} overflow-hidden transition-[height,border-color,box-shadow] duration-200 ${
          isLeft ? 'hud-skew-left' : 'hud-skew-right'
        }`}
        style={
          palette.glowShadow !== 'none' ? { boxShadow: palette.glowShadow } : undefined
        }
      >
        {/* 1) Underlying Full Previous Layer Bar (e.g. Emerald under Layer 2, Golden under Layer 3) */}
        {showUnderlay && palette.underlayCss && (
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-90"
            style={{ background: palette.underlayCss }}
          >
            <div className="absolute inset-0 bg-[#070a14]/20" />
          </div>
        )}

        {/* 2) Smooth White/Crimson Delayed Damage Trail */}
        {hasTrailingDamage && (
          <div
            key={`trail-${currentLayerIndex}`}
            aria-hidden="true"
            className={`absolute top-0 bottom-0 transition-[width] duration-200 ease-out ${
              isLeft
                ? 'left-0 bg-gradient-to-r from-red-600 via-rose-500 to-rose-100/95'
                : 'right-0 bg-gradient-to-l from-red-600 via-rose-500 to-rose-100/95'
            }`}
            style={{ width: `${trailInCurrentLayer}%` }}
          />
        )}

        {/* 3) Active Current Layer HP Fill */}
        {fillInCurrentLayer > 0 && (
          <div
            key={`fill-${currentLayerIndex}`}
            className={`absolute top-0 bottom-0 ${
              isLeft ? 'left-0' : 'right-0'
            } ${activeGradientClass}`}
            style={{ width: `${fillInCurrentLayer}%` }}
          >
            {/* Top 3D convex armor glass sheen */}
            <div className="absolute inset-x-0 top-0 h-[42%] bg-gradient-to-b from-white/30 to-transparent pointer-events-none" />
            {/* Animated specular sweep on crossing 2,000+ HP / Armored Tiers */}
            {isArmoredTier && (
              <div className="absolute inset-0 rage-full-shimmer pointer-events-none" />
            )}
            {/* Crisp glowing leading-edge meniscus separating current layer from underlying layer */}
            {fillInCurrentLayer < 99.4 && (
              <div
                className={`absolute inset-y-0 w-[2px] bg-white/95 shadow-[0_0_8px_#ffffff] pointer-events-none ${
                  isLeft ? 'right-0' : 'left-0'
                }`}
              />
            )}
          </div>
        )}

        {/* 4) Subtle 200-HP Tick Segments (20%, 40%, 60%, 80% of each 1,000-HP layer) */}
        {isMultiLayer &&
          [20, 40, 60, 80].map((pct) => (
            <div
              key={pct}
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-0 w-[1px] ${
                isArmoredTier ? 'bg-slate-950/55 shadow-[1px_0_0_rgba(255,255,255,0.16)]' : 'bg-slate-950/35'
              }`}
              style={{ [isLeft ? 'left' : 'right']: `${pct}%` }}
            />
          ))}

        {/* Awakening (35%) & Desperation (15%) Threshold Ticks */}
        {awakenTickPct !== null && awakenTickPct > 2 && awakenTickPct < 98 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 w-[1px] bg-amber-300/45"
            style={{ [isLeft ? 'left' : 'right']: `${awakenTickPct}%` }}
          />
        )}
        {despTickPct !== null && despTickPct > 2 && despTickPct < 98 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 w-[1px] bg-rose-300/55"
            style={{ [isLeft ? 'left' : 'right']: `${despTickPct}%` }}
          />
        )}

        {/* Awakening Max-HP Bonus Marker on single-layer bar */}
        {!isMultiLayer && (f.formHpBonusPct ?? 0) > 0 && (
          <div
            className="pointer-events-none absolute inset-y-0 w-[2px] bg-yellow-300 shadow-[0_0_6px_#fde047]"
            style={{
              [isLeft ? 'left' : 'right']: `${Math.max(
                5,
                Math.min(98, 100 / (1 + (f.formHpBonusPct ?? 0) / 100))
              )}%`,
            }}
            title={
              isEn
                ? `Awakening Buff +${f.formHpBonusPct}% Max HP`
                : `Buff Thức Tỉnh +${f.formHpBonusPct}% Máu Tối Đa`
            }
          />
        )}

        {/* 5) Crisp Numeric HP Readout + Glowing Multi-Layer Badge Pill */}
        <div
          className={`absolute inset-0 z-10 flex items-center py-0 leading-none text-[10.5px] sm:text-[11.5px] font-mono-num font-extrabold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] [text-shadow:0_1px_3px_rgba(0,0,0,0.98),0_0_2px_rgba(0,0,0,0.98)] ${
            isLeft ? 'pl-2.5 pr-4 justify-between' : 'pl-4 pr-2.5 justify-between flex-row-reverse'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 py-0 leading-none whitespace-nowrap">
            <span className="py-0 leading-none">
              {displayHpInt.toLocaleString('en-US')} / {Math.round(maxHp).toLocaleString('en-US')}
            </span>
            {(f.formHpBonusPct ?? 0) > 0 && (
              <span className="hidden sm:inline-flex px-1 py-[1px] rounded bg-slate-950/80 border border-amber-300/70 text-[8.5px] text-amber-200 leading-none">
                +{f.formHpBonusPct}% {isEn ? 'HP' : 'MÁU'}
              </span>
            )}
          </span>

          <span
            className={`inline-flex items-center gap-1 py-0 leading-none whitespace-nowrap ${
              isLeft ? 'flex-row' : 'flex-row-reverse'
            }`}
          >
            {f.isBurning && (
              <span className="text-[9px] text-orange-300 font-impact uppercase leading-none">
                BURN
              </span>
            )}
            {f.isWet && (
              <span className="text-[9px] text-sky-300 font-impact uppercase leading-none">
                WET
              </span>
            )}

            {isMultiLayer && (
              <span
                data-testid={isLeft ? 'p1-hp-layer-badge' : 'p2-hp-layer-badge'}
                className={`inline-flex items-center gap-1 px-1.5 py-[1px] rounded border font-impact text-[9px] sm:text-[9.5px] font-bold tracking-wider leading-none ${
                  hp <= 0
                    ? 'bg-slate-950/90 border-rose-500/80 text-rose-300'
                    : palette.badgeClass
                }`}
              >
                {/* Stacked Layer Pips */}
                <span
                  aria-hidden="true"
                  className={`hidden sm:inline-flex items-center gap-[2px] ${
                    isLeft ? '' : 'flex-row-reverse'
                  }`}
                >
                  {Array.from({ length: visiblePipCount }, (_, idx) => {
                    const layerNum = idx + 1;
                    const filled = hp > 0 && layerNum <= currentLayerIndex;
                    const pipColor = getHpLayerPalette(layerNum, isLeft).pipHex;
                    return (
                      <span
                        key={layerNum}
                        className="w-1.5 h-2 -skew-x-12 rounded-[1px] border border-black/70"
                        style={{
                          backgroundColor: filled ? pipColor : 'rgba(15, 23, 42, 0.85)',
                          boxShadow: filled ? `0 0 4px ${pipColor}` : undefined,
                        }}
                      />
                    );
                  })}
                </span>

                {hp <= 0 ? (
                  <span>×0</span>
                ) : currentLayerIndex >= 2 ? (
                  <span>
                    ×{currentLayerIndex}{' '}
                    <span className="hidden lg:inline">
                      {isEn ? palette.badgeTextEn : palette.badgeTextVi}
                    </span>
                    <span className="hidden md:inline lg:hidden">
                      {isEn ? palette.badgeShortEn : palette.badgeShortVi}
                    </span>
                  </span>
                ) : (
                  <span>
                    ×1/{totalLayers}
                  </span>
                )}
              </span>
            )}
          </span>
        </div>
      </div>
    </div>
  );
});

const FighterStatusCluster = memo(function FighterStatusCluster({
  f,
  align,
  isTraining,
  freeMeter,
  flagship,
  shipStatusPills,
  onFireFlagship,
  onTransform,
  onTriggerAwaken,
  onCallAssist,
  onTagSwitch,
  onHighSpeedChase,
  onToggleSubMode,
}: {
  f: FighterHudState;
  align: 'left' | 'right';
  isTraining: boolean;
  freeMeter?: boolean;
  flagship?: FlagshipHudState | null;
  shipStatusPills?: ShipCombatStatusPill[];
  onFireFlagship?: () => void;
  onTransform?: (tier: number) => void;
  onTriggerAwaken?: () => void;
  onCallAssist?: () => void;
  onTagSwitch?: (benchOrder?: 1 | 2) => void;
  onHighSpeedChase?: () => void;
  onToggleSubMode?: () => void;
}) {
  const settings = useGameSettings();
  const { isEn, lang } = useI18n();
  const b = settings.bindings;
  const k = formatKeyCode;
  const spec = getCharacterSpec(f.characterId);
  const catalogEntry = FIGHTER_CATALOG[f.characterId] ?? FIGHTER_CATALOG.luffy;
  const accentColor = catalogEntry.accentColor;
  const displayFighterName = f.name ? getLocalizedFighterName(f.characterId, lang) || f.name : getLocalizedFighterName(f.characterId, lang);
  const displayFormName = getLocalizedFormName(f.formId, f.formName, lang);

  const stamPct = Math.max(0, Math.min(100, (f.stamina / Math.max(1, f.maxStamina)) * 100));

  const isLeft = align === 'left';
  const atApexForm = f.formIndex >= spec.forms.length - 1;
  const effectiveAwakenReady = freeMeter && !atApexForm ? 'max' : f.awakenReady ?? 'none';
  const awakenProgress = Math.max(0, Math.min(1, Math.max(f.rage / 300, f.haki / 100)));
  const awakenCircumference = 2 * Math.PI * 10;
  const awakenDashOffset = awakenCircumference * (1 - awakenProgress);
  const assistCd = f.assistCooldown ?? 0;
  const switchCd = f.switchCooldown ?? 0;

  const skillEnergyPct = Math.max(
    0,
    Math.min(100, ((f.skillEnergy ?? 100) / Math.max(1, f.maxSkillEnergy ?? 100)) * 100)
  );

  return (
    <div
      className={`fsc flex flex-col gap-1 w-[40vw] max-w-[478px] min-w-0 ${
        isLeft ? 'items-start' : 'items-end'
      }`}
    >
      {/* Sleek Ink-Glass Anime Manga Status Plate (Strictly Contained — Zero Overflow) */}
      <div
        className={`relative overflow-hidden box-border flex items-center gap-2.5 w-full rounded-xl bg-[#070b15]/94 border px-3 py-2.5 ${
          isLeft ? 'flex-row' : 'flex-row-reverse'
        }`}
        style={{
          borderColor: f.desperationReady
            ? 'rgba(239, 68, 68, 0.72)'
            : f.isAwakened || f.formIndex > 0
              ? `${accentColor}aa`
              : f.maxHp >= 2000 || f.hp > 2000
                ? 'rgba(217, 70, 239, 0.52)'
                : 'rgba(51, 65, 85, 0.78)',
          boxShadow: `0 6px 22px rgba(3, 5, 11, 0.62), inset 0 1px 0 ${accentColor}2e`,
        }}
      >
        {/* Crisp Slanted Parallelogram Portrait Frame with Hero Accent Rim */}
        <div
          className="relative shrink-0 p-[2px] rounded-sm"
          style={{
            background: `linear-gradient(135deg, ${accentColor}, rgba(15, 23, 42, 0.95))`,
          }}
        >
          <div
            className={`relative bg-[#080d1a] overflow-hidden ${
              isLeft ? 'hud-portrait-slant-left' : 'hud-portrait-slant-right'
            }`}
          >
            <CharacterPortrait
              id={f.characterId}
              formId={
                spec.forms[f.formIndex]?.id === 'luffy_gear4'
                  ? `luffy_gear4_${f.subMode}`
                  : spec.forms[f.formIndex]?.id
              }
              isGear5={spec.forms[f.formIndex]?.id === 'luffy_gear5'}
              alt={`${f.name} portrait`}
              className="w-14 h-14"
              imgClassName="w-full h-full object-cover object-[50%_15%]"
            />
          </div>
          <span
            className={`absolute -bottom-1 ${
              isLeft ? '-left-0.5' : '-right-0.5'
            } px-1.5 py-0.5 text-[9px] font-impact font-bold leading-none rounded-sm border border-[#070a14] ${
              isLeft ? 'bg-amber-400 text-stone-950' : 'bg-sky-400 text-stone-950'
            }`}
          >
            {isLeft ? 'P1' : isTraining ? 'DMY' : 'P2'}
          </span>
        </div>

        <div
          className={`flex-1 min-w-0 max-w-full overflow-hidden flex flex-col ${
            isLeft ? 'items-start' : 'items-end'
          }`}
        >
          <div
            className={`flex items-center gap-2 w-full min-w-0 ${
              isLeft ? 'justify-between' : 'justify-between flex-row-reverse'
            }`}
          >
            <div className={`flex flex-col min-w-0 flex-1 ${isLeft ? 'items-start' : 'items-end'}`}>
              {/* One line at any size: a second one would push the whole panel down over what stands below it. */}
              <span
                className="font-display text-sm md:text-base font-black text-white tracking-wide truncate max-w-full leading-tight"
                style={{ textWrap: 'nowrap' }}
              >
                {displayFighterName}
              </span>
              <div
                className={`flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] font-impact tracking-wider mt-0.5 leading-tight min-w-0 max-w-full ${
                  isLeft ? 'justify-start' : 'justify-end'
                }`}
                style={{ color: accentColor }}
              >
                <span
                  data-testid={isLeft ? 'p1-form-name' : 'p2-form-name'}
                  className="truncate max-w-[190px]"
                >
                  {displayFormName}
                </span>
                {f.isAwakened && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      data-testid={isLeft ? 'p1-awakened-tag' : 'p2-awakened-tag'}
                      className="text-amber-300 font-bold whitespace-nowrap"
                    >
                      {isEn ? 'AWAKENED +15%' : 'THỨC TỈNH +15%'}
                    </span>
                  </>
                )}
                {f.desperationReady && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      data-testid={isLeft ? 'p1-desperation-tag' : 'p2-desperation-tag'}
                      className="text-rose-400 font-bold whitespace-nowrap"
                    >
                      {isEn ? 'DESPERATION' : 'ĐƯỜNG CÙNG'}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0" aria-label={`Rounds won: ${f.roundsWon}`}>
              {[0, 1].map((idx) => (
                <span
                  key={idx}
                  className={`w-3 h-3 rotate-45 border border-slate-950 ${
                    f.roundsWon > idx ? 'bg-amber-400' : 'bg-slate-800/90'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Multi-Layer Stacked Anime HP Bar (1,000 HP per Layer, Boss / Awakened Style) */}
          <MultiLayerAnimeHpBar f={f} isLeft={isLeft} isEn={isEn} />

          {/* 3 Diamond-Cut Rage Segments (Inset px-1 so skewed corners never touch card edge) */}
          <RageThreeBarMeter
            rage={f.rage}
            isLeft={isLeft}
            isEn={isEn}
            testId={isLeft ? 'p1-rage-gauge' : 'p2-rage-gauge'}
          />

          {/* Contained Dark Telemetry Pill Chips (Wraps cleanly inside card — never spills onto arena) */}
          <div
            data-testid={isLeft ? 'p1-telemetry-row' : 'p2-telemetry-row'}
            className={`w-full min-w-0 max-w-full px-0.5 mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[9.5px] sm:text-[10px] font-mono-num leading-none ${
              isLeft ? 'justify-start' : 'justify-end'
            }`}
          >
            {/* Stamina Pill + Mini Bar */}
            <span className="inline-flex items-center gap-1.5 bg-slate-950/80 px-1.5 py-0.5 rounded border border-white/10 text-slate-100 font-semibold whitespace-nowrap [text-shadow:0_1px_2px_rgba(0,0,0,0.95)]">
              <span
                aria-hidden="true"
                className="w-6 sm:w-7 h-1.5 bg-[#0b101d] border border-slate-700/90 rounded-full overflow-hidden shrink-0"
              >
                <span
                  className={`block h-full bg-sky-400 ${isLeft ? '' : 'ml-auto'}`}
                  style={{ width: `${stamPct}%` }}
                />
              </span>
              <span>STM {Math.round(f.stamina)}</span>
            </span>

            {/* Skill Energy Pill + Mini Bar */}
            <span className="inline-flex items-center gap-1.5 bg-slate-950/80 px-1.5 py-0.5 rounded border border-white/10 text-violet-200 font-semibold whitespace-nowrap [text-shadow:0_1px_2px_rgba(0,0,0,0.95)]">
              <span
                aria-hidden="true"
                className="w-6 sm:w-7 h-1.5 bg-[#0b101d] border border-slate-700/90 rounded-full overflow-hidden shrink-0"
              >
                <span
                  className={`block h-full bg-violet-400 ${isLeft ? '' : 'ml-auto'}`}
                  style={{ width: `${skillEnergyPct}%` }}
                />
              </span>
              <span>
                {isEn ? 'EN' : 'NL'} {Math.round(f.skillEnergy ?? 100)}
              </span>
            </span>

            {/* Rage Numeric Pill */}
            <span
              className={`inline-flex items-center px-1.5 py-0.5 rounded border whitespace-nowrap [text-shadow:0_1px_2px_rgba(0,0,0,0.95)] ${
                f.rageBars === 3
                  ? 'bg-amber-950/75 border-amber-400/45 text-amber-300 font-bold'
                  : 'bg-slate-950/80 border-white/10 text-amber-200 font-semibold'
              }`}
            >
              {isEn ? 'RAGE' : 'NỘ'} {Math.round(f.rage)}/300
            </span>

            {/* Rune Slots & Crit Rate Pills */}
            {f.critRatePct !== undefined && (
              <>
                <span className="inline-flex items-center bg-slate-950/80 px-1.5 py-0.5 rounded border border-white/10 text-cyan-200 font-semibold whitespace-nowrap [text-shadow:0_1px_2px_rgba(0,0,0,0.95)]">
                  {isEn ? 'Runes' : 'Ngọc'} {f.equippedRuneCount ?? 0}/18
                </span>
                <span className="inline-flex items-center bg-slate-950/80 px-1.5 py-0.5 rounded border border-cyan-400/25 text-cyan-300 font-bold whitespace-nowrap [text-shadow:0_1px_2px_rgba(0,0,0,0.95)]">
                  {isEn ? 'CRIT' : 'CM'} {Math.round(f.critRatePct)}%
                </span>
              </>
            )}

            {/* Active Ship Buff / Poison / Armor-Break Status Pills */}
            {shipStatusPills &&
              shipStatusPills.map((pill) => (
                <span
                  key={pill.id}
                  data-testid={`${isLeft ? 'p1' : 'p2'}-ship-status-${pill.id}`}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border font-extrabold whitespace-nowrap [text-shadow:0_1px_2px_rgba(0,0,0,0.95)]"
                  style={{
                    borderColor: `${pill.colorHex}aa`,
                    backgroundColor: pill.isDebuff ? 'rgba(69, 10, 26, 0.86)' : 'rgba(8, 20, 38, 0.88)',
                    color: pill.colorHex,
                  }}
                >
                  <span>{getLocalizedFightText(pill.labelVi, lang)}</span>
                  <span className="text-white">{pill.valueLabel}</span>
                  <span className="text-[8.5px] text-slate-300">{pill.remainingSec.toFixed(1)}s</span>
                </span>
              ))}
          </div>

          <PassiveMeter id={f.characterId} v={f.passive} en={isEn} required={!!ultimateSpec(f.characterId,f.formIndex,f.subMode==='snakeman').requiredPassiveStacks}/>
          {/* Live Flagship Naval Cannon Rage Gauge (0% -> 100% Nộ Pháo · Auto-Fires at 100% or [H] at >=80%) */}
          {flagship && (() => {
            const shipPct = Math.max(
              0,
              Math.min(100, (flagship.shipRage / Math.max(1, flagship.maxShipRage || 100)) * 100)
            );
            const nearFull = shipPct >= 80;
            const canClickFire = Boolean(isLeft && onFireFlagship && (flagship.canManualFire || freeMeter));
            const shipArtSrc = resolveHudShipArtworkPath(flagship.shipId);

            const localizedShipName = getLocalizedShipName(flagship.shipId, flagship.shipName, lang);
            const localizedRoleBadge = getLocalizedShipRoleBadge(flagship.shipId, flagship.roleBadgeVi, lang);
            const localizedCannonName = getLocalizedFightText(flagship.cannonName, lang);

            return (
              <div
                data-testid={isLeft ? 'p1-flagship-hud-badge' : 'p2-flagship-hud-badge'}
                onClick={
                  canClickFire
                    ? () => {
                        onFireFlagship?.();
                      }
                    : undefined
                }
                title={
                  isEn
                    ? `${localizedShipName} · Lv.${flagship.level} · ${localizedCannonName} (${localizedRoleBadge}) — Auto-fires at 100% Ship Rage${isLeft ? ' · Press [H] at 80%+ to fire early!' : ''}`
                    : `${localizedShipName} · Lv.${flagship.level} · ${localizedCannonName} (${localizedRoleBadge}) — Tự động khai hỏa khi đạt 100% Nộ Pháo${isLeft ? ' · Bấm [H] từ 80% để khai hỏa sớm!' : ''}`
                }
                className={`w-full mt-1.5 rounded-lg bg-[#050914]/92 border px-2 py-1 flex items-center gap-2 transition-colors ${
                  isLeft ? 'flex-row' : 'flex-row-reverse'
                } ${canClickFire ? 'pointer-events-auto cursor-pointer hover:brightness-110' : ''} ${
                  nearFull ? 'animate-pulse' : ''
                }`}
                style={{
                  borderColor: nearFull ? flagship.accentHex : `${flagship.accentHex}75`,
                  boxShadow: nearFull ? `0 0 12px ${flagship.accentHex}4d` : undefined,
                }}
              >
                <div
                  className="relative w-9 h-7 rounded-md border overflow-hidden shrink-0 flex items-center justify-center"
                  style={{
                    borderColor: `${flagship.accentHex}88`,
                    backgroundColor: `${flagship.accentHex}20`,
                    color: flagship.accentHex,
                  }}
                >
                  <Anchor className="w-3.5 h-3.5 opacity-80" />
                  <img
                    src={shipArtSrc}
                    alt={flagship.shipName}
                    decoding="async"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0 flex flex-col gap-1">
                  <div
                    className={`flex items-center justify-between gap-1.5 text-[9.5px] leading-none min-w-0 ${
                      isLeft ? 'flex-row' : 'flex-row-reverse'
                    }`}
                  >
                    <span
                      className={`inline-flex items-center gap-1 font-bold min-w-0 ${
                        isLeft ? 'flex-row' : 'flex-row-reverse'
                      }`}
                      style={{ color: flagship.accentHex }}
                    >
                      <span className="truncate max-w-[118px] text-white font-extrabold">
                        {localizedShipName} · Lv.{flagship.level}
                      </span>
                      <span
                        className="hidden sm:inline-block lp:hidden truncate px-1 py-[1px] rounded border text-[8px] font-impact uppercase tracking-wider shrink-[9]"
                        style={{
                          borderColor: `${flagship.accentHex}88`,
                          backgroundColor: `${flagship.accentHex}20`,
                          color: flagship.accentHex,
                        }}
                      >
                        {localizedRoleBadge}
                      </span>
                    </span>

                    <span className="font-mono-num text-[9px] font-extrabold whitespace-nowrap shrink-0 text-amber-200">
                      {canClickFire
                        ? `${isEn ? '[H] FIRE' : '[H] KHAI HỎA'} · ${Math.round(shipPct)}%`
                        : `${isEn ? 'CANNON' : 'NỘ PHÁO'} ${Math.round(shipPct)}%`}
                    </span>
                  </div>

                  <div className="relative w-full h-2 rounded-full bg-[#090e1c] border border-slate-700/85 overflow-hidden">
                    <div
                      className={`absolute inset-y-0 ${isLeft ? 'left-0' : 'right-0'} transition-[width] duration-100`}
                      style={{
                        width: `${shipPct}%`,
                        background: isLeft
                          ? `linear-gradient(90deg, ${flagship.secondaryHex || flagship.accentHex}, ${flagship.accentHex}, #ffffff)`
                          : `linear-gradient(270deg, ${flagship.secondaryHex || flagship.accentHex}, ${flagship.accentHex}, #ffffff)`,
                      }}
                    />
                    {nearFull && (
                      <div className="absolute inset-0 rage-full-shimmer pointer-events-none" />
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Sleek Dark Control Chips: [E] Awaken + Forms (1-5) + High-Speed Chase */}
      {isLeft && onTransform && (
        <div className="pointer-events-auto flex flex-wrap items-center gap-1 pl-2">
          {onTriggerAwaken && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="p1-awaken-button"
              onClick={(e) => {
                e.currentTarget.blur();
                onTriggerAwaken();
              }}
              title={
                isEn
                  ? `Press [${k(b.p1_awaken)}] to Awaken · Hold [${k(b.p1_awaken)}] 0.6s to revert to Base keeping Rage`
                  : `Nhấn [${k(b.p1_awaken)}] để Thức Tỉnh biến hình · Giữ [${k(b.p1_awaken)}] 0.6s để hạ về Base giữ nguyên Nộ`
              }
              aria-label="Jump Force Awakening Button (Key E)"
              className={`flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                atApexForm
                  ? 'bg-[#0d1323]/90 border-amber-400 text-amber-300 font-bold'
                  : effectiveAwakenReady === 'max'
                    ? 'bg-rose-950/90 border-amber-300 text-amber-200 font-bold'
                    : effectiveAwakenReady === 'half'
                      ? 'bg-[#0d1323]/90 border-amber-400/85 text-amber-200 font-bold'
                      : 'bg-[#0d1323]/85 border-stone-700 text-slate-300 hover:border-amber-400/70'
              }`}
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 -rotate-90 shrink-0" aria-hidden="true">
                <circle
                  cx="12"
                  cy="12"
                  r="10"
                  fill="none"
                  stroke="rgba(15,23,42,0.7)"
                  strokeWidth="2.6"
                />
                <circle
                  cx="12"
                  cy="12"
                  r="10"
                  fill="none"
                  stroke={effectiveAwakenReady === 'max' ? '#fde047' : '#f59e0b'}
                  strokeWidth="2.6"
                  strokeDasharray={awakenCircumference}
                  strokeDashoffset={awakenDashOffset}
                  strokeLinecap="round"
                />
              </svg>
              <span>[{k(b.p1_awaken)}]</span>
              <span>
                {atApexForm
                  ? isEn
                    ? `HOLD [${k(b.p1_awaken)}] BASE`
                    : `GIỮ [${k(b.p1_awaken)}] HẠ`
                  : effectiveAwakenReady === 'max'
                    ? 'MAX AWAKEN!'
                    : effectiveAwakenReady === 'half'
                      ? 'AWAKEN!'
                      : `${Math.round(awakenProgress * 100)}%`}
              </span>
            </button>
          )}

          {f.characterId === 'luffy_post_ts' && onToggleSubMode && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="p1-snakeman-hotkey-button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleSubMode();
              }}
              title={
                isEn
                  ? `Press [${k(b.p1_gear4_toggle)}] to enter Gear 4 Snakeman`
                  : `Nhấn [${k(b.p1_gear4_toggle)}] để vào Gear 4 Snakeman`
              }
              aria-label={`Enter Gear 4 Snakeman (Key ${k(b.p1_gear4_toggle)})`}
              className="flex items-center gap-1 rounded-md border border-cyan-300/75 bg-gradient-to-r from-cyan-950/90 via-[#0d2330] to-amber-950/80 px-2 py-0.5 text-[10px] font-impact font-bold uppercase tracking-wider text-cyan-100 shadow-[0_0_9px_rgba(34,211,238,0.24)] transition-colors hover:border-amber-300 hover:text-amber-100 whitespace-nowrap shrink-0"
            >
              <span aria-hidden="true">🐍</span>
              <span>[{k(b.p1_gear4_toggle)}] SNAKEMAN</span>
            </button>
          )}

          {spec.forms.map((form) => {
            const unlocked = isTraining || form.tier === 0 || f.haki >= form.hakiCost;
            const active = f.formIndex === form.tier;
            const iconUrl = resolveSpecAssetPath(form.iconAsset);
            const formKeys = [b.p1_form1, b.p1_form2, b.p1_form3, b.p1_form4, b.p1_form5] as const;
            const hotkeyLabel = k(formKeys[form.tier] ?? `Digit${form.hotkey}`);
            return (
              <button
                key={form.id}
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTransform(form.tier);
                }}
                aria-label={`Transform to ${form.name} (Key ${hotkeyLabel})`}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-impact uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#162038] border-amber-400 text-amber-300 font-bold'
                    : unlocked
                      ? 'bg-[#0d1323]/85 border-stone-700 text-slate-200 hover:border-amber-400/70'
                      : 'bg-[#080c17]/80 border-slate-800 text-slate-500'
                }`}
              >
                {iconUrl && (
                  <img
                    src={iconUrl}
                    alt=""
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-3.5 h-3.5 rounded-full object-cover"
                  />
                )}
                <span>[{hotkeyLabel}]</span>
                <span>
                  {form.tier === 0
                    ? 'Base'
                    : form.id.includes('gear')
                      ? `G${form.tier + 1}`
                      : `T${form.tier}`}
                </span>
              </button>
            );
          })}

          {f.canHighSpeedChase && onHighSpeedChase && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="p1-aerial-chase-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onHighSpeedChase();
              }}
              className="px-2 py-0.5 rounded-md border border-cyan-400/85 bg-[#0d1323]/90 hover:border-cyan-300 text-cyan-300 text-[10px] font-impact font-bold uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0"
            >
              [{k(b.p1_chase)} / {k(b.p1_dash)}] {isEn ? 'CHASE!' : 'TRUY KÍCH!'}
            </button>
          )}
        </div>
      )}

      {/* Jump Force 3v3 Partner Bench Cards ([L] Assist & [V] Mid-Combo Tag Switch) */}
      {f.bench && f.bench.length > 0 && (
        <div
          data-testid={isLeft ? 'p1-bench-strip' : 'p2-bench-strip'}
          className={`flex flex-wrap items-center gap-1.5 ${
            isLeft ? 'pl-2 pointer-events-auto' : 'pr-2 justify-end'
          }`}
        >
          {f.bench.map((member) => {
            const isAssistSlot = member.benchOrder === 1;
            const assistOnCd = assistCd > 0.05;
            const switchOnCd = switchCd > 0.05;
            const benchMaxRage = Math.max(1, member.maxRage || 300);
            const benchRage = Math.max(0, Math.min(benchMaxRage, member.rage ?? 0));
            const benchRagePct = Math.round((benchRage / benchMaxRage) * 100);
            const isBenchRageMax = benchRage >= 300;
            const isBenchKo = member.hp !== undefined && member.hp <= 0;
            return (
              <div
                key={`${member.characterId}-${member.benchOrder}`}
                className={`flex items-center gap-1.5 bg-[#070a14]/82 border rounded-md px-1.5 py-0.5 ${
                  isBenchKo
                    ? 'border-rose-900/70 opacity-55 grayscale'
                    : member.assistActive
                      ? 'border-amber-400/80'
                      : isBenchRageMax
                        ? 'border-amber-300/85 shadow-[0_0_10px_rgba(251,191,36,0.3)]'
                        : 'border-stone-700/80'
                }`}
              >
                <CharacterPortrait
                  id={member.characterId}
                  isGear5={member.isGear5}
                  alt={`${member.name} bench`}
                  className="w-6 h-6 rounded-sm border border-slate-900 shrink-0"
                  imgClassName="w-full h-full object-cover object-[50%_18%]"
                />
                <div className="flex flex-col leading-none min-w-0">
                  <span className="text-[10px] font-impact font-bold text-slate-100 uppercase tracking-wide truncate max-w-[76px]">
                    {getLocalizedFighterName(member.characterId, lang)}
                  </span>
                  <span className="text-[9px] text-amber-300/90 truncate max-w-[76px]">
                    {isBenchKo ? (isEn ? 'KO' : 'HẠ GỤC') : getLocalizedFormName('', member.formName, lang)}
                  </span>
                  <div
                    className="mt-1 flex items-center gap-1"
                    aria-label={
                      isEn
                        ? `${getLocalizedFighterName(member.characterId, lang)} Rage ${benchRage} of ${benchMaxRage}`
                        : `Nộ ${member.name} ${benchRage} trên ${benchMaxRage}`
                    }
                  >
                    <div className="relative h-1.5 flex-1 min-w-[52px] rounded-full bg-slate-950/95 border border-amber-500/35 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-150 ${
                          isBenchRageMax
                            ? 'bg-gradient-to-r from-amber-400 via-yellow-200 to-amber-300 shadow-[0_0_8px_rgba(253,224,71,0.85)]'
                            : 'bg-gradient-to-r from-amber-600 via-amber-400 to-yellow-300'
                        }`}
                        style={{ width: `${benchRagePct}%` }}
                      />
                    </div>
                    <span
                      className={`font-mono-num text-[8px] font-bold leading-none ${
                        isBenchRageMax ? 'text-yellow-200' : 'text-amber-300/85'
                      }`}
                    >
                      {isBenchKo ? 'KO' : benchRage}
                    </span>
                  </div>
                </div>

                {isLeft && !isBenchKo && (
                  <div className="flex items-center gap-1 ml-0.5">
                    {isAssistSlot && onCallAssist && (
                      <button
                        type="button"
                        tabIndex={-1}
                        data-testid="p1-assist-button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onCallAssist();
                        }}
                        aria-label={isEn ? `Call ${member.name} for an assist [${k(b.p1_assist)}]` : `Gọi ${member.name} trợ đánh [${k(b.p1_assist)}]`}
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-mono-num font-bold uppercase cursor-pointer whitespace-nowrap ${
                          assistOnCd && !freeMeter
                            ? 'bg-[#080c17] text-slate-400 border-slate-800'
                            : 'bg-[#0d1323]/90 hover:border-amber-300 border-amber-400/70 text-amber-300'
                        }`}
                      >
                        {assistOnCd && !freeMeter ? `${assistCd.toFixed(1)}s` : `[${k(b.p1_assist)}] Assist`}
                      </button>
                    )}
                    {onTagSwitch && (
                      <button
                        type="button"
                        tabIndex={-1}
                        data-testid={`p1-switch-button-${member.benchOrder}`}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onTagSwitch(member.benchOrder);
                        }}
                        aria-label={
                          member.benchOrder === 1
                            ? isEn
                              ? `Tag Partner 1 [${k(b.p1_tag)}] (${getLocalizedFighterName(member.characterId, lang)})`
                              : `Đổi Đồng Đội 1 [${k(b.p1_tag)}] (${member.name})`
                            : isEn
                              ? `Tag Partner 2 [${k(b.p1_tag_alt)}] (${getLocalizedFighterName(member.characterId, lang)})`
                              : `Đổi Đồng Đội 2 [${k(b.p1_tag_alt)}] (${member.name})`
                        }
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-mono-num font-bold uppercase cursor-pointer whitespace-nowrap ${
                          switchOnCd && !freeMeter
                            ? 'bg-[#080c17] text-slate-400 border-slate-800'
                            : 'bg-[#0d1323]/90 hover:border-cyan-300 border-cyan-400/70 text-cyan-300'
                        }`}
                      >
                        {switchOnCd && !freeMeter
                          ? `${switchCd.toFixed(1)}s`
                          : member.benchOrder === 1
                            ? `[${k(b.p1_tag)}] ${isEn ? 'TAG' : 'ĐỔI'}`
                            : `[${k(b.p1_tag_alt)}] ${isEn ? 'TAG' : 'ĐỔI'}`}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});

const SKILL_SLOTS: SkillSlot[] = ['W_U', 'S_U', 'S_I', 'U_neutral', 'I_neutral', 'W_I', 'O_ult'];

/** A move's picture inside a one-line button. */
const PillArt = ({ art, big }: { art?: string; big?: boolean }) =>
  art ? (
    <span className={`relative shrink-0 overflow-hidden rounded ${big ? 'h-7 w-7 -my-0.5 -ml-1' : 'h-5 w-5 -ml-1'}`}>
      <SkillPicture art={art} />
    </span>
  ) : null;

export const CombatHUD = memo(function CombatHUD({
  hud,
  onTransformP1,
  onTriggerAwakenP1,
  onCallAssistP1,
  onTagSwitchP1,
  onHighSpeedChaseP1,
  onToggleGear4SubMode,
  onTriggerSkillP1,
  onTriggerHeavyP1,
  onTriggerConditionalP1,
  onTriggerCustomSkillP1,
  onSkipCinematic,
  onQteCommit,
  onQteDirection,
  onQteDragStart,
  onQteDragMove,
  onQteDragEnd,
  onQteTimingTap,
  onApplyTrainingPreset,
  onSetTrainingDummyMode,
  onSetDummyCharacter,
  onSetDummyForm,
  onSetInfiniteCooldowns,
  onToggleFreeCamera,
  onResetTraining,
  onSetStage,
  onSetWeather,
  onUploadVrm,
  onOpenMoveList,
  onOpenSettings,
  onPause,
  onToggleMute,
  onToggleVideoRecord,
  onFireFlagshipP1,
  onTriggerTeamUltimateP1,
  onPeekMobaMap,
  onMobaMinimapPeek,
  onMobaPing,
  onTeamChat,
  onMobaRecall,
  onMobaSurrender,
  onMobaShopBuy,
  onOpenMobaShop,
  onMobaAllyUnion,
  onMobaCastSummoner,
  onMobaSelectSummoner,
  onMobaCameraAction,
  touchControls,
  onTriggerRelayTagV,
  onDeclineRelayTag,
}: CombatHUDProps) {
  const settings = useGameSettings();
  const { isEn, lang, stageLabel } = useI18n();
  const b = settings.bindings;
  const k = formatKeyCode;
  const [hoverSkill,setHoverSkill]=useState<{slot:SkillSlot;x:number;bottom:number}|null>(null);
  useEffect(()=>{
    if(!hoverSkill)return;
    const close=()=>setHoverSkill(null);
    window.addEventListener('keydown',close,true);
    window.addEventListener('pointerdown',close,true);
    window.addEventListener('blur',close);
    return ()=>{
      window.removeEventListener('keydown',close,true);
      window.removeEventListener('pointerdown',close,true);
      window.removeEventListener('blur',close);
    };
  },[hoverSkill]);
  const [labExpanded, setLabExpanded] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [dummyPickerOpen, setDummyPickerOpen] = useState(false);
  const [mapPickerOpen, setMapPickerOpen] = useState(false);
  const [failedMapThumbs, setFailedMapThumbs] = useState<Record<string, boolean>>({});
  const [combosExpanded, setCombosExpanded] = useState(false);
  const [mobaTabHeld, setMobaTabHeld] = useState(false);
  const [mobaScoreboardPinned, setMobaScoreboardPinned] = useState(false);
  const mobaTabDownAtRef = useRef<number>(0);
  const [heldMoveDir, setHeldMoveDir] = useState<'W' | 'S' | null>(null);
  const [mobaShopOpen, setMobaShopOpen] = useState(false);
  const [mobaRosterOpen, setMobaRosterOpen] = useState<boolean | null>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() =>
    typeof window !== 'undefined'
      ? { w: window.innerWidth, h: window.innerHeight }
      : { w: 1440, h: 900 }
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId = 0;
    const syncViewport = () => {
      rafId = 0;
      const w = window.innerWidth;
      const h = window.innerHeight;
      setViewport((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };
    const onResize = () => {
      if (!rafId) rafId = window.requestAnimationFrame(syncViewport);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const hudScale = Math.min(1, Math.max(0.68, Math.min(viewport.w / 1360, viewport.h / 780)));
  const dockScale = Math.min(1, Math.max(0.72, Math.min(viewport.w / 1280, viewport.h / 760)));
  const mobaMinimapScale = Math.min(
    1,
    Math.max(0.66, Math.min(viewport.w / 1360, viewport.h / 780))
  );
  // Free width between the two hero panels at the top (a phone has its own layout, touchHud.css).
  const isPhoneLayout = viewport.h <= 480 || (viewport.w <= 620 && viewport.h > viewport.w);
  const heroPanelGap = isPhoneLayout
    ? Infinity
    : viewport.w - 2 * (14 + Math.min(viewport.w * 0.4, 478) * hudScale) - 14;
  // The bar of the 5v5 is some 800 px wide at full size (no key panel there), that of the other modes 1100.
  const bottomLeftOverlapsDock = (hud as { mobaRift?: { active?: boolean } | null }).mobaRift?.active
    ? 12 + 296 * hudScale + 8 > viewport.w / 2 - 411 * dockScale
    : viewport.w < 1560;
  const leftColumnW = viewport.w < 640 ? 198 : 220;
  // Map, pings and shop button (360) above the hero panel (310): do both fit under each other?
  const leftColumnTight =
    10 + 360 * mobaMinimapScale + 310 * hudScale + (bottomLeftOverlapsDock ? 138 * dockScale + 12 : 12) > viewport.h;
  const rosterFits = viewport.w >= 1180 && viewport.h >= 560;
  const rosterVisible = mobaRosterOpen ?? rosterFits;
  const rosterShort = 130 + 792 * hudScale > viewport.h;
  const [combatGuideOpen, setCombatGuideOpen] = useState(false);
  const [summonerPickerOpen, setSummonerPickerOpen] = useState(false);
  const [dismissedNavalBannerId, setDismissedNavalBannerId] = useState<number | null>(null);
  const mobaMusic = useMobaMusicToggle(hud.muted);
  const matchRegion = liveOpsClient.getRealtimeState().activeMatchStart?.region?.toUpperCase();
  const [onlinePingMs, setOnlinePingMs] = useState<number>(() =>
    liveOpsClient.getRealtimeState().pingMs
  );
  const vrmInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!hud.onlineMode) return;
    return liveOpsClient.subscribeRealtime((snap) => {
      setOnlinePingMs((prev) => (prev === snap.pingMs ? prev : snap.pingMs));
    });
  }, [hud.onlineMode]);

  useEffect(() => {
    if (!mapPickerOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setMapPickerOpen(false);
      }
    };
    window.addEventListener('keydown', handleEscape, true);
    return () => window.removeEventListener('keydown', handleEscape, true);
  }, [mapPickerOpen]);

  const p1Spec = useMemo(() => getCharacterSpec(hud.p1.characterId), [hud.p1.characterId]);
  const p2Spec = useMemo(() => getCharacterSpec(hud.p2.characterId), [hud.p2.characterId]);
  const p1Form = p1Spec.forms[hud.p1.formIndex] ?? p1Spec.forms[0];
  const scrolls = hud.p1.scrollIds;
  const { skills: activeSkills, ids: scrollBySlot } = useMemo(
    () => withSkillScrolls(getActiveFormSkills(p1Form, hud.p1.subMode), hud.p1.characterId, hud.p1.formIndex, scrolls),
    [p1Form, hud.p1.subMode, hud.p1.characterId, hud.p1.formIndex, scrolls]
  );
  const skillArts = useMemo(() => {
    const out = {} as Record<SkillSlot, string | undefined>;
    for (const slot of SKILL_SLOTS) {
      const scroll = scrollBySlot[slot];
      out[slot] = scroll ? shopSkillArt(scroll) : skillArt(hud.p1.characterId, hud.p1.formIndex, slot, p1Form.id, hud.p1.subMode);
    }
    return out;
  }, [scrollBySlot, hud.p1.characterId, hud.p1.formIndex, p1Form.id, hud.p1.subMode]);
  useEffect(() => warmSkillArt(hud.p1.characterId, p1Spec.forms), [hud.p1.characterId, p1Spec]);
  const conditionalSkills = p1Form.conditionalSkills;
  const skillGlyphs = useMemo(() => heroGlyphs(hud.p1.characterId, activeSkills), [hud.p1.characterId, activeSkills]);
  const skillTint = heroTint(hud.p1.characterId, hud.p1.formIndex, hud.p1.formId, hud.p1.subMode);
  const p1Gear5 = hud.p1.formId === 'luffy_gear5';
  const usesRage = usesRageForSkills(hud.p1.characterId);
  const isTraining = hud.mode === 'training';
  const freeMeter = isTraining && hud.trainingInfiniteCooldowns;
  const allCharacters = useMemo(() => getCharactersData().characters, []);

  const handleQteCommitSafe = useCallback(() => onQteCommit?.(), [onQteCommit]);
  const handleQteDragStartSafe = useCallback(() => onQteDragStart?.(), [onQteDragStart]);
  const handleQteDragMoveSafe = useCallback((v: number) => onQteDragMove?.(v), [onQteDragMove]);
  const handleQteDragEndSafe = useCallback(() => onQteDragEnd?.(), [onQteDragEnd]);
  const handleQteTimingTapSafe = useCallback(() => onQteTimingTap?.(), [onQteTimingTap]);

  const extP1ForMemo = hud.p1 as FighterHudState & {
    formSkills?: FighterHudState['customSkills'];
  };
  const activeHudCustomSkills = useMemo(() => {
    const formSkills = extP1ForMemo.formSkills;
    const customSkills = hud.p1.customSkills;
    if (!formSkills?.length && !customSkills?.length) return [];
    const mergedSkillMap = new Map<
      string,
      NonNullable<FighterHudState['customSkills']>[number]
    >();
    for (const entry of formSkills ?? []) {
      mergedSkillMap.set(entry.skillId, entry);
    }
    for (const entry of customSkills ?? []) {
      if (!mergedSkillMap.has(entry.skillId)) {
        mergedSkillMap.set(entry.skillId, entry);
      }
    }
    return Array.from(mergedSkillMap.values());
  }, [extP1ForMemo.formSkills, hud.p1.customSkills]);

  const activeComboSpecs = useMemo(() => {
    const ids = hud.p1.equippedComboTechs;
    if (!ids?.length) return [];
    const resolved: (typeof COMBO_TECHNIQUE_CATALOG)[number][] = [];
    for (const cid of ids) {
      const found = COMBO_TECHNIQUE_MAP.get(cid);
      if (found) resolved.push(found);
    }
    return resolved;
  }, [hud.p1.equippedComboTechs]);

  const unionSquadHeroes = useMemo(() => {
    const heroes: Array<{
      key: string;
      characterId: CharacterId;
      formId?: string;
      isGear5?: boolean;
      name: string;
    }> = [];
    if (hud.p1.hp > 0) {
      heroes.push({
        key: `active-${hud.p1.characterId}`,
        characterId: hud.p1.characterId,
        formId: hud.p1.formId,
        isGear5: hud.p1.formId === 'luffy_gear5',
        name: hud.p1.name,
      });
    }
    const benchList = hud.p1.bench ?? [];
    if (benchList.length > 0) {
      for (const bm of benchList) {
        if (bm.hp === undefined || bm.hp > 0) {
          heroes.push({
            key: `bench-${bm.benchOrder}-${bm.characterId}`,
            characterId: bm.characterId,
            isGear5: bm.isGear5,
            name: bm.name,
          });
        }
      }
    } else if (
      (hud.teamFormat === '3v3' || hud.canTeamUltimate || hud.teamUltChargePct > 0) &&
      Array.isArray(hud.p1SquadIds)
    ) {
      for (let i = 0; i < hud.p1SquadIds.length && heroes.length < 3; i++) {
        const cid = hud.p1SquadIds[i];
        if (!heroes.some((h) => h.characterId === cid)) {
          heroes.push({
            key: `squad-${i}-${cid}`,
            characterId: cid,
            name: cid,
          });
        }
      }
    }
    return heroes.slice(0, 3);
  }, [
    hud.p1.hp,
    hud.p1.characterId,
    hud.p1.formId,
    hud.p1.name,
    hud.p1.bench,
    hud.teamFormat,
    hud.canTeamUltimate,
    hud.teamUltChargePct,
    hud.p1SquadIds,
  ]);
  const isDuoUnionSquad = unionSquadHeroes.length === 2;
  const showSquadUnionHud =
    hud.teamFormat === '3v3' ||
    hud.canTeamUltimate ||
    hud.teamUltChargePct > 0 ||
    (hud.p1.bench !== undefined && hud.p1.bench.length >= 1);

  const p1HpRatio = hud.p1.maxHp > 0 ? hud.p1.hp / hud.p1.maxHp : 1;
  const isDesperationCritical = hud.p1.hp > 0 && p1HpRatio <= 0.15;
  const isAwakenedWarning = hud.p1.hp > 0 && p1HpRatio <= 0.35;

  const comboJoltScale =
    hud.p1.comboCount >= 20 ? 1.08 : hud.p1.comboCount % 2 === 0 ? 1.04 : 0.99;
  const extShipHud = hud as HudSnapshotWithShip;
  const flagshipHud = extShipHud.flagshipHud ?? null;
  const p2FlagshipHud = extShipHud.p2FlagshipHud ?? null;
  const p1ShipStatusPills = extShipHud.p1ShipStatusPills;
  const p2ShipStatusPills = extShipHud.p2ShipStatusPills;
  const navalBanner: ActiveNavalBarrageBanner | null =
    extShipHud.activeNavalBarrageBanner ?? null;
  const hudExt = hud as HudSnapshotExt;
  const tacticalBattlefield = hudExt.tacticalBattlefield ?? null;
  const mobaRift = hudExt.mobaRift ?? null;
  const isMobaRift = Boolean(mobaRift?.active);
  const isRelayDuel = Boolean(hud.relayDuel);
  const activeCombatBucket: CombatGuideKind = useMemo(() => {
    // Three heroes one after the other are still a duel: no lanes, no towers to teach.
    if (isRelayDuel) return '1v1';
    if (!isMobaRift && hud.teamFormat === '3v3' && tacticalBattlefield?.active) return 'arena3v3';
    if (isMobaRift || hud.teamFormat === '3v3' || hud.onlineMode === 'RANKED_3V3') return '3v3';
    if (
      hud.onlineMode === 'TREASURE_RUSH_2V2' ||
      Boolean(hud.treasureRushHud) ||
      Boolean(tacticalBattlefield?.active && tacticalBattlefield.modeLabel?.includes('2V2'))
    ) {
      return '2v2';
    }
    return '1v1';
  }, [isRelayDuel, isMobaRift, hud.teamFormat, hud.onlineMode, hud.treasureRushHud, tacticalBattlefield]);
  const isPlayingOrPaused = hud.phase === 'playing' || hud.phase === 'paused';
  const touchScreen = useTouchScreen();
  const touchHud = Boolean(touchControls) && (touchScreen || viewport.h <= 480);
  const toolIcon = touchHud ? 'w-5 h-5' : 'w-3.5 h-3.5';
  /** Phone held upright: the score takes the first row, the map and the tools go under it. */
  const upright = touchHud && viewport.w < 620;
  const topRow = upright ? 52 : 0;
  /** Phone: the combo counts sit between the hero panels (sideways) or under them (upright), clear of the buttons. */
  const touchCombo = upright || (touchHud && viewport.w >= 700 && viewport.h <= 480);
  useEffect(() => {
    if (!isPlayingOrPaused) {
      setCombatGuideOpen(false);
      return;
    }
    const isFirstIpOrBot = hud.botPractice || getServerIpOnboardingState().sessionFirstIpActive;
    // The guide teaches the keys: nothing to learn from it on a touch screen.
    if (isFirstIpOrBot && !touchHud) setCombatGuideOpen(!hasSeenMapCombatGuide(activeCombatBucket));
  }, [isPlayingOrPaused, activeCombatBucket, touchHud, hud.botPractice]);
  const isUnlimitedTime = hudExt.unlimitedTime !== false;
  const p1RespawnSec = Math.max(0, tacticalBattlefield?.p1RespawnSec ?? 0);

  const mobaLocalHero = useMemo(() => {
    if (!mobaRift?.active) return null;
    return (
      mobaRift.heroes.find((h) => h.uid === mobaRift.localUid) ??
      mobaRift.heroes.find((h) => h.team === mobaRift.localTeam) ??
      mobaRift.heroes[0] ??
      null
    );
  }, [mobaRift]);

  // Full names for the tooltips, short ones for the narrow captions under the buttons.
  const moveNames = SKILL_SLOTS.map((slot) =>
    getLocalizedSkillName(scrollBySlot[slot] ?? slot, activeSkills[slot]?.name ?? slot, lang)
  );
  const specialNames = (['Y_awakened', 'P_desperation', 'F_finisher'] as const).map((id) =>
    conditionalSkills?.[id] ? getLocalizedSkillName(id, conditionalSkills[id].name, lang) : ''
  );
  const moveCaptions = getShortMoveNames([...moveNames, ...specialNames]);
  const [awakenedCaption, desperationCaption, finisherCaption] = moveCaptions.slice(SKILL_SLOTS.length);

  const skillStates = {} as Record<SkillSlot, SkillState>;
  for (const slot of SKILL_SLOTS) {
    skillStates[slot] = readSkill(slot, activeSkills[slot], hud.p1, {
      moba: isMobaRift,
      level: mobaLocalHero?.level ?? 1,
      free: Boolean(freeMeter),
    });
  }

  const handleMobaPeekResolved = useCallback(
    (target: { x: number; z: number } | null) => {
      if (onMobaMinimapPeek) {
        onMobaMinimapPeek(target);
      } else {
        onPeekMobaMap?.(target);
      }
    },
    [onMobaMinimapPeek, onPeekMobaMap]
  );

  const minimapRift = useStepped(mobaRift, 110);
  const mobaRiftRef = useRef(mobaRift);
  mobaRiftRef.current = mobaRift;
  const handleRosterPeek = useCallback(
    (uid: string) => {
      const rift = mobaRiftRef.current;
      const hero = rift?.heroes.find((h) => h.uid === uid);
      if (hero) handleMobaPeekResolved(uid === rift?.localUid ? null : { x: hero.x, z: hero.z });
    },
    [handleMobaPeekResolved]
  );

  const handleOpenMobaShopResolved = useCallback(() => {
    if (onOpenMobaShop) {
      onOpenMobaShop();
    } else {
      setMobaShopOpen((prev) => !prev);
    }
  }, [onOpenMobaShop]);

  useEffect(() => {
    if (!isMobaRift) {
      setMobaTabHeld(false);
      setMobaScoreboardPinned(false);
      setMobaShopOpen(false);
      setSummonerPickerOpen(false);
      return;
    }

    const handleTabDown = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        if (!e.repeat) {
          mobaTabDownAtRef.current = performance.now();
          setMobaTabHeld(true);
        }
      } else if (e.code === 'Escape') {
        setMobaTabHeld(false);
        setMobaScoreboardPinned(false);
      }
    };
    const handleTabUp = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        const heldMs = performance.now() - mobaTabDownAtRef.current;
        setMobaTabHeld(false);
        if (heldMs < 240) {
          setMobaScoreboardPinned((prev) => !prev);
        }
      }
    };
    const handleBlur = () => setMobaTabHeld(false);
    const handleToggleShopEvent = () => {
      if (!onOpenMobaShop) {
        setMobaShopOpen((prev) => !prev);
      }
    };
    const handleToggleScoreboardEvent = () => {
      setMobaScoreboardPinned((prev) => !prev);
    };
    const handleToggleGuideEvent = () => {
      setCombatGuideOpen((prev) => !prev);
    };

    window.addEventListener('keydown', handleTabDown);
    window.addEventListener('keyup', handleTabUp);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('gld3d:moba-toggle-shop', handleToggleShopEvent);
    window.addEventListener('gld3d:moba-toggle-scoreboard', handleToggleScoreboardEvent);
    window.addEventListener('gld3d:moba-toggle-guide', handleToggleGuideEvent);
    return () => {
      window.removeEventListener('keydown', handleTabDown);
      window.removeEventListener('keyup', handleTabUp);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('gld3d:moba-toggle-shop', handleToggleShopEvent);
      window.removeEventListener('gld3d:moba-toggle-scoreboard', handleToggleScoreboardEvent);
      window.removeEventListener('gld3d:moba-toggle-guide', handleToggleGuideEvent);
    };
  }, [isMobaRift, onOpenMobaShop]);

  useEffect(() => {
    const onMoveKeyDown = (e: KeyboardEvent) => {
      if (e.code === b.p1_up) setHeldMoveDir('W');
      else if (e.code === b.p1_down) setHeldMoveDir('S');
    };
    const onMoveKeyUp = (e: KeyboardEvent) => {
      if (e.code === b.p1_up || e.code === b.p1_down) {
        setHeldMoveDir((prev) =>
          (e.code === b.p1_up && prev === 'W') || (e.code === b.p1_down && prev === 'S')
            ? null
            : prev
        );
      }
    };
    const onMoveBlur = () => setHeldMoveDir(null);
    window.addEventListener('keydown', onMoveKeyDown);
    window.addEventListener('keyup', onMoveKeyUp);
    window.addEventListener('blur', onMoveBlur);
    return () => {
      window.removeEventListener('keydown', onMoveKeyDown);
      window.removeEventListener('keyup', onMoveKeyUp);
      window.removeEventListener('blur', onMoveBlur);
    };
  }, [b.p1_up, b.p1_down]);

  const renderTouchHud = (controls: TouchControls) => {
    const p1 = hud.p1;
    const hero = mobaLocalHero;
    const level = hero?.level ?? 1;
    const extras: TouchExtra[] = [];
    if (isMobaRift && onMobaRecall) {
      const going = Boolean(hero?.recalling);
      extras.push({
        id: 'recall', label: going ? (isEn ? 'Stop recall' : 'Dừng biến về') : isEn ? 'Recall' : 'Biến về',
        art: going ? <X /> : <Anchor />, tint: '#38bdf8', glow: going,
        onPress: () => onMobaRecall(going ? true : undefined),
      });
    }
    if (!isMobaRift) {
      const apex = p1.formIndex >= p1Spec.forms.length - 1;
      const charge = Math.max(0, Math.min(1, Math.max(p1.rage / 300, p1.haki / 100)));
      const canAwaken = !apex && (freeMeter || (p1.awakenReady ?? 'none') !== 'none');
      if (!apex) {
        extras.push({
          id: 'awaken', label: isEn ? 'Awaken' : 'Thức tỉnh', art: <Zap fill="currentColor" />, tint: '#fbbf24',
          fill: charge, glow: canAwaken, dim: !canAwaken, onPress: onTriggerAwakenP1,
        });
      }
      if (p1.canHighSpeedChase && onHighSpeedChaseP1) {
        extras.unshift({
          id: 'chase', label: isEn ? 'Chase' : 'Truy kích', art: isEn ? 'CHASE' : 'TRUY KÍCH', tint: '#22d3ee', glow: true,
          onPress: onHighSpeedChaseP1,
        });
      }
    }
    // Team relay: the partners on the bench, and their assist.
    for (const mate of isMobaRift ? [] : p1.bench ?? []) {
      if (mate.hp !== undefined && mate.hp <= 0) continue;
      const mateName = getLocalizedFighterName(mate.characterId, lang);
      extras.push({
        id: `tag-${mate.benchOrder}`, label: isEn ? `Swap to ${mateName}` : `Đổi sang ${mateName}`, tint: '#22d3ee',
        cd: freeMeter ? 0 : p1.switchCooldown ?? 0, max: 5,
        art: (
          <span className="relative block h-full w-full">
            <CharacterPortrait id={mate.characterId} isGear5={mate.isGear5} alt="" className="h-full w-full"
              imgClassName="h-full w-full object-cover object-[50%_15%]" />
            <ArrowLeftRight aria-hidden className="absolute inset-x-0 bottom-0 mx-auto h-3.5 w-full bg-slate-950/75 text-cyan-300" />
          </span>
        ),
        onPress: () => onTagSwitchP1(mate.benchOrder as 1 | 2),
      });
      if (mate.benchOrder === 1) {
        extras.push({
          id: 'assist', label: isEn ? 'Call the assist' : 'Gọi hỗ trợ', tint: '#fbbf24', art: isEn ? 'ASSIST' : 'HỖ TRỢ',
          cd: freeMeter ? 0 : p1.assistCooldown ?? 0, max: 8, onPress: onCallAssistP1,
        });
      }
    }
    const early = hero ? getMobaEarlyUnlockStatus(hero) : null;
    if (hero && early && early.nextTier !== null) {
      extras.push({
        id: 'awaken', label: isEn ? 'Awaken' : 'Thức tỉnh', art: <Zap fill="currentColor" />, tint: '#e879f9',
        fill: Math.min(1, (hero.awaken ?? 0) / MOBA_PROGRESSION.awaken.max), glow: early.ready, dim: !early.ready,
        onPress: onTriggerAwakenP1,
      });
    }
    const unlocked = hero ? hero.unlockedFormTier ?? getMobaUnlockedFormTier(hero.fighterId, level) : 0;
    for (const form of p1Spec.forms) {
      const open = isMobaRift ? form.tier <= unlocked : isTraining || form.tier === 0 || p1.haki >= form.hakiCost;
      if (form.tier === p1.formIndex || !open) continue;
      const name = form.tier === 0 ? (isEn ? 'Base form' : 'Dạng gốc') : getLocalizedFormName(form.id, form.name, lang);
      extras.push({
        id: `form-${form.tier}`, label: name, tint: form.tier === 0 ? '#94a3b8' : '#fbbf24',
        art: (
          <CharacterPortrait id={p1.characterId} formId={form.id} isGear5={form.id === 'luffy_gear5'}
            alt="" className="h-full w-full" imgClassName="h-full w-full object-cover object-[50%_15%]" />
        ),
        onPress: () => onTransformP1(form.tier),
      });
    }
    if (p1.characterId === 'luffy_post_ts' && p1.formIndex === 3 && onToggleGear4SubMode) {
      extras.push({ id: 'snakeman', label: 'Snakeman', art: '🐍', tint: '#22d3ee', onPress: onToggleGear4SubMode });
    }
    const special = (id: ConditionalSkillId, ready: boolean) => {
      const skill = conditionalSkills?.[id];
      if (!skill || !ready) return;
      extras.push({
        id, label: getLocalizedSkillName(id, skill.name, lang), glow: true, tint: '#fde047',
        art: <SkillIcon kind={skillGlyph(p1.characterId, skill)} tint="#f59e0b" art={specialArt(p1.characterId, id)} />,
        onPress: () => onTriggerConditionalP1(id),
      });
    };
    special('Y_awakened', p1.isAwakened && (usesRage ? p1.rage >= 100 : (p1.skillEnergy ?? 0) >= 35));
    special('P_desperation', p1.desperationReady && !p1.desperationUsed);
    special('F_finisher', p1.comboFinisherReady);
    for (const sk of activeHudCustomSkills) {
      const type = (getCustomSkillById(sk.skillId) as { type?: string } | undefined)?.type ?? sk.skillId;
      extras.push({
        id: `custom-${sk.skillId}`, label: getLocalizedSkillName(sk.skillId, sk.name, lang), tint: sk.accentHex,
        art: <SkillIcon kind={skillGlyph(p1.characterId, { type })} tint={sk.accentHex} art={shopSkillArt(sk.skillId)} />,
        cd: sk.cooldown, max: sk.maxCooldown, dim: sk.rageCost > 0 && p1.rage < sk.rageCost,
        onPress: () => onTriggerCustomSkillP1?.(sk.skillId),
      });
    }
    const union = mobaRift?.allyUnion;
    if (union && !union.voted && (union.pact ? union.pact.mine : union.ready)) {
      extras.unshift({
        id: 'union', label: isEn ? 'Joint ultimate' : 'Hợp kích', tint: '#fde047', glow: true,
        art: isEn ? 'UNION' : 'HỢP KÍCH', onPress: () => onMobaAllyUnion?.(),
      });
    }

    const spellId: MobaSummonerSpellId = hero?.summonerSpellId ?? 'flash';
    const spell = summonerLook(spellId, level);
    const follow = p1.followUp;
    const names = {} as Record<SkillSlot, string>;
    SKILL_SLOTS.forEach((slot, i) => { names[slot] = moveNames[i]; });
    const needsStacks = !!ultimateSpec(p1.characterId, p1.formIndex, p1.subMode === 'snakeman').requiredPassiveStacks;

    return (
      <>
        <TouchHud
          en={isEn}
          w={viewport.w}
          h={viewport.h}
          quiet={
            Boolean((hud.cinematic?.active && !skillStates.O_ult.again) || hud.tacticalShopOpen || mobaTabHeld || mobaScoreboardPinned || hud.observationQte?.active) ||
            (isMobaRift ? hero?.alive === false : p1.hp <= 0)
          }
          controls={controls}
          hero={{
            id: p1.characterId, formId: p1.formId, gear5: p1Gear5, tint: skillTint,
            blade: skillGlyph(p1.characterId, { type: 'gatling' }) === 'barrage' ? 'fist' : skillGlyph(p1.characterId, { type: 'gatling' }),
          }}
          skills={SKILL_SLOTS.map((slot) => skillStates[slot])}
          glyphs={skillGlyphs}
          arts={skillArts}
          names={names}
          follow={follow ? `${follow.band}${follow.charges > 1 ? ' ×' + follow.charges : ''} ${follow.sec.toFixed(1)}s` : undefined}
          vitals={isMobaRift ? {
            hp: p1.hp, maxHp: p1.maxHp, shield: Math.max(0, hero?.shieldHp ?? 0), rage: p1.rage,
            energy: ((p1.skillEnergy ?? 100) / Math.max(1, p1.maxSkillEnergy ?? 100)) * 100,
            level, xp: hero ? Math.min(1, hero.xp / Math.max(1, hero.xpToNext)) : 0,
          } : undefined}
          spell={isMobaRift ? {
            id: spellId, name: isEn ? spell.nameEn : spell.nameVi, tint: spell.accentHex,
            cd: Math.max(0, hero?.summonerCooldownSec ?? 0), max: Math.max(1, hero?.summonerMaxCooldownSec ?? spell.cooldownSec),
            art: MobaSummonerSpellSvg, onPress: onMobaCastSummoner, onHold: () => setSummonerPickerOpen(true),
          } : undefined}
          extras={extras}
        >
          {isMobaRift && <PassiveMeter id={p1.characterId} v={hero?.passive} en={isEn} required={needsStacks} />}
        </TouchHud>
        {summonerPickerOpen && (
          <SummonerPicker
            equipped={spellId}
            isEn={isEn}
            onPick={onMobaSelectSummoner}
            onClose={() => setSummonerPickerOpen(false)}
            className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          />
        )}
      </>
    );
  };

  return (
    <div
      onMouseDownCapture={(e) => {
        if (e.target instanceof HTMLElement && e.target.closest('button')) {
          e.preventDefault();
        }
      }}
      className="fixed inset-0 z-20 pointer-events-none select-none"
    >
      {/* Manga Conic Speedlines Overlay during Impact Frames */}
      {hud.impactFrameMode !== 'none' && (
        <div className="fixed inset-0 pointer-events-none manga-speedlines-overlay" />
      )}

      {/* Peripheral Crimson Desperation / Awakening Screen Vignette */}
      {isAwakenedWarning && (
        <div
          data-testid="low-hp-vignette"
          className={`fixed inset-0 pointer-events-none ${
            isDesperationCritical
              ? 'low-hp-vignette-desperation'
              : 'low-hp-vignette-awakened'
          }`}
        />
      )}

      {/* CINEMATIC ULTIMATE LETTERBOX BARS + 60 FPS SAKUGA ANIME MOVIE PUNCH CUTSCENE */}
      {hud.cinematic?.active && !hud.cinematic.union && settings.gameplay.sakugaCutscenes && (
        <UltimateSakugaCinema
          key={hud.cinematic.castSequence}
          cinematic={hud.cinematic}
          isTraining={isTraining}
          onSkip={onSkipCinematic}
        />
      )}

      {(isMobaRift ? !!mobaRift : showSquadUnionHud) && (
        <UnionSakuga film={(isMobaRift ? mobaRift?.unionFilm : hud.duelUnionFilm) ?? null} low={hud.graphicsQuality === 'low'} full={settings.gameplay.sakugaCutscenes} />
      )}

      {/* What the R does next: stays in sight over the letterbox */}
      {hud.phase === 'playing' && !touchHud && !hud.tacticalShopOpen && skillStates.O_ult.again && (
        <StepPrompt press={skillStates.O_ult.again} en={isEn} keyLabel={k(b.p1_ult)} />
      )}
      {hud.phase === 'playing' && isMobaRift && !touchHud && !hud.tacticalShopOpen && !skillStates.O_ult.again && (skillStates.U_neutral.chain || skillStates.I_neutral.chain) && (
        <ChainPrompt presses={[skillStates.U_neutral.chain, skillStates.I_neutral.chain].filter((c) => !!c)} en={isEn}
          keys={{ Q: k(b.p1_skill1), E: k(b.p1_skill2) }} />
      )}

      {/* KENBUNSHOKU ("HAKI QUAN SÁT CẤP CAO") ULTIMATE DODGE QTE (z-40 above letterbox) */}
      {hud.observationQte?.active && (
        <ObservationHakiQTE
          qte={hud.observationQte}
          touch={touchHud}
          onDirection={onQteDirection}
          onCommit={touchHud ? () => onQteCommit?.(true) : handleQteCommitSafe}
          onDragStart={handleQteDragStartSafe}
          onDragMove={handleQteDragMoveSafe}
          onDragEnd={handleQteDragEndSafe}
          onTimingTap={handleQteTimingTapSafe}
        />
      )}

      {/* GRAND LINE RIFT DEDICATED MOBA HUD (Top-Left Minimap + Top-Center Broadcast & Camera Bar + Continuous Right Esports Roster + Events + Recall + Respawn + Tab Scoreboard) */}
      {isMobaRift && mobaRift && !hud.cinematic?.active && (() => {
        const mobaExt = mobaRift;
        const activeMapTheme =
          MOBA_MAP_THEMES.find((t) => t.id === mobaExt.mapTheme) ?? MOBA_MAP_THEMES[0];
        const hudThemeFx =
          MOBA_HUD_THEME_VISUALS[activeMapTheme.id] ?? MOBA_HUD_THEME_VISUALS.grandline_classic;
        const localHero = mobaLocalHero;
        const t1AliveTowers = mobaRift.towers.filter((t) => t.team === 1 && t.alive).length;
        const t2AliveTowers = mobaRift.towers.filter((t) => t.team === 2 && t.alive).length;
        const nowMs = Date.now();
        const recentEvents = mobaRift.recentEvents
          .filter((ev) => isMajorAnnouncementEvent(ev, nowMs))
          .slice(-2)
          .map(ev => ev.kind === 'tower_destroyed' && ev.actorUid
            ? {...ev, actorFighterId: mobaRift.heroes.find(h => h.uid === ev.actorUid)?.fighterId}
            : ev);
        const bossesEvolved = Boolean(
          mobaExt.bossesEvolved10Min ||
            mobaRift.elapsedSec >= 600 ||
            mobaRift.monsters.some((m) => m.evolved10Min)
        );
        const allyHeroes = mobaRift.heroes.filter((h) => h.team === mobaRift.localTeam);
        const enemyHeroes = mobaRift.heroes.filter((h) => h.team !== mobaRift.localTeam);
        // Turrets, minions and the rows below keep the colour of their side: team 1 blue, team 2 red.
        const onBlueSide = mobaRift.localTeam === 1;
        const sideName = (blue: boolean) => (blue ? (isEn ? 'BLUE' : 'XANH') : isEn ? 'RED' : 'ĐỎ');
        const cameraLocked = mobaExt.cameraLocked !== false;
        const activeSurrender =
          mobaRift.surrender && mobaRift.surrender.team === mobaRift.localTeam && mobaRift.surrender.active
            ? mobaRift.surrender
            : null;
        const scoreboardOpen = mobaTabHeld || mobaScoreboardPinned;

        const p1HpMax = Math.max(1, hud.p1.maxHp);
        const p1ShieldHp = Math.max(0, Math.round(localHero?.shieldHp ?? 0));
        const p1HpTotalBarDenom = Math.max(1, p1HpMax + p1ShieldHp);
        const p1HpFillPct = Math.max(0, Math.min(100, (hud.p1.hp / p1HpTotalBarDenom) * 100));
        const p1ShieldFillPct = Math.max(0, Math.min(100 - p1HpFillPct, (p1ShieldHp / p1HpTotalBarDenom) * 100));
        const p1RagePct = Math.max(0, Math.min(100, (hud.p1.rage / 300) * 100));
        const p1StamPctLeft = Math.max(0, Math.min(100, (hud.p1.stamina / Math.max(1, hud.p1.maxStamina)) * 100));
        const p1EnPctLeft = Math.max(
          0,
          Math.min(100, ((hud.p1.skillEnergy ?? 100) / Math.max(1, hud.p1.maxSkillEnergy ?? 100)) * 100)
        );

        return (
          <>
            {/* Theme-Matched Lightweight Screen-Edge Atmosphere Vignette */}
            <div
              data-testid="moba-theme-atmosphere-vignette"
              aria-hidden="true"
              className="fixed inset-0 z-10 pointer-events-none"
              style={{ backgroundImage: hudThemeFx.vignetteBg }}
            />

            {/* Top-Left Grand Line Rift Minimap + 4 Tactical Ping Buttons */}
            <MobaRiftMinimapPanel
              buy={onMobaShopBuy} shop={handleOpenMobaShopResolved}
              mobaRift={minimapRift ?? mobaExt}
              localUid={localHero?.uid ?? ''}
              scale={mobaMinimapScale}
              shopBeside={leftColumnTight}
              touch={touchHud}
              topRow={topRow}
              isEn={isEn}
              onMobaMinimapPeek={handleMobaPeekResolved}
              onMobaPing={onMobaPing}
            />
            {onTeamChat && (
              <div
                className="moba-chat-dock"
                style={{ left: Math.round(22 + leftColumnW * mobaMinimapScale), top: topRow + Math.round(leftColumnTight ? 92 + 72 * mobaMinimapScale : 96) }}
              >
                <TeamChat localUid={mobaRift.localUid} en={isEn} onSend={onTeamChat} covered={scoreboardOpen || Boolean(hud.tacticalShopOpen)} />
              </div>
            )}

            <RiftScore scale={Math.min(hudScale, viewport.w / 490)}
              en={isEn} clock={formatMatchClockMMSS(mobaRift.elapsedSec)}
              theme={isEn ? activeMapTheme.badgeEn : activeMapTheme.badgeVi}
              blue={mobaRift.team1Kills} red={mobaRift.team2Kills}
              blueTowers={t1AliveTowers} redTowers={t2AliveTowers} own={mobaRift.localTeam} settings={onOpenSettings}/>

            {/* Prominent [TAB] Team Total Gold Comparison Pill directly beneath Top Score Dial */}
            {(() => {
              const calcTeamGold = (teamNum: 1 | 2) =>
                mobaRift.heroes
                  .filter((h) => h.team === teamNum)
                  .reduce((sum, h) => {
                    const itemSum = h.items.reduce((a, id) => a + (MOBA_ITEM_MAP[id]?.cost ?? 0), 0);
                    return sum + Math.round((h.gold || 0) + itemSum);
                  }, 0);
              const t1Gold = calcTeamGold(1);
              const t2Gold = calcTeamGold(2);
              const fmtGoldK = (val: number) => `${(val / 1000).toFixed(1)}k`;
              return (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="moba-topbar-gold-tab-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setMobaScoreboardPinned((p) => !p);
                  }}
                  title={
                    isEn
                      ? 'Press [Tab] or click to inspect Team Total Gold & Full Scoreboard'
                      : 'Nhấn phím [Tab] hoặc bấm vào đây để soi Tổng Vàng 2 Đội & Bảng Điểm'
                  }
                  style={{
                    transform: `translateX(-50%) scale(${Math.min(hudScale, viewport.w / 490)})`,
                    transformOrigin: 'top center',
                  }}
                  className={`fixed top-[66px] left-1/2 z-30 pointer-events-auto inline-flex items-center gap-2 rounded-full border px-3 py-0.5 text-[10px] font-mono-num font-black shadow-lg transition-all cursor-pointer ${
                    scoreboardOpen
                      ? 'border-amber-300 bg-amber-500/25 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.4)]'
                      : 'border-amber-400/55 bg-[#070e1f]/90 hover:border-amber-300 text-slate-100'
                  }`}
                >
                  <span className="text-cyan-300"><CoinMark /> {fmtGoldK(t1Gold)}</span>
                  <span className="rounded bg-amber-400/90 px-1.5 py-[0.5px] text-[9px] font-black text-stone-950">
                    {touchHud ? 'VS' : '[TAB]'}
                  </span>
                  <span className="text-rose-300">{fmtGoldK(t2Gold)} <CoinMark /></span>
                </button>
              );
            })()}

            {/* 3v3 Tactical Bush Stealth & Active Crowd Control Status Pills */}
            {(mobaRift.localInBush || mobaRift.localActiveCc) && (
              <div
                data-testid="moba-stealth-cc-status"
                className="fixed bottom-[156px] [@media(min-height:600px)]:bottom-[calc(clamp(132px,23vh,216px)+60px)] left-1/2 -translate-x-1/2 z-40 pointer-events-none flex flex-col items-center gap-1.5"
              >
                {mobaRift.localInBush && (
                  <div
                    className={`flex items-center gap-2 rounded-full border px-4 py-1 backdrop-blur-md ${
                      mobaRift.localBushRevealed
                        ? 'border-amber-400/85 bg-amber-950/90 shadow-[0_0_20px_rgba(251,191,36,0.45)]'
                        : mobaRift.localLurking
                          ? 'border-emerald-300 bg-emerald-950/90 shadow-[0_0_22px_rgba(95,240,180,0.6)]'
                          : 'border-emerald-400/70 bg-emerald-950/85'
                    }`}
                  >
                    <span
                      className={`inline-block w-2 h-2 rounded-full ${
                        mobaRift.localBushRevealed ? 'bg-amber-400' : 'bg-emerald-400'
                      }`}
                    />
                    <span
                      className={`text-[11px] font-black uppercase tracking-wider ${
                        mobaRift.localBushRevealed ? 'bg-transparent text-amber-200' : 'text-emerald-200'
                      }`}
                    >
                      {mobaRift.localBushRevealed
                        ? isEn
                          ? 'REVEALED IN BRUSH'
                          : 'BỊ LỘ TẦM NHÌN TRONG BỤI'
                        : mobaRift.localLurking
                          ? isEn
                            ? 'LYING IN WAIT · UNSEEN · SEES FARTHER'
                            : 'ĐANG RÌNH · ĐỊCH KHÔNG THẤY · NHÌN XA HƠN'
                          : isEn
                            ? 'HIDDEN IN BRUSH · UNSEEN BY ENEMIES'
                            : 'ĐANG ẨN TRONG BỤI · ĐỊCH KHÔNG THẤY'}
                    </span>
                  </div>
                )}
                {mobaRift.localActiveCc && (
                  <div className="min-w-[200px] rounded-xl border border-amber-400/85 bg-slate-950/92 px-3.5 py-1.5 shadow-[0_0_20px_rgba(251,191,36,0.45)] backdrop-blur-md">
                    <div className="flex items-center justify-between gap-3 text-[11px] font-black uppercase tracking-wider text-amber-200">
                      <span>⚡ {formatCcLabel(mobaRift.localActiveCc.kind, isEn ? 'en' : 'vi')}</span>
                      <span className="font-mono-num text-amber-300">
                        {(mobaRift.localActiveCc.remainingMs / 1000).toFixed(1)}s
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-400 to-rose-500 transition-[width] duration-75"
                        style={{
                          width: `${Math.max(6, Math.min(100, (mobaRift.localActiveCc.remainingMs / 1500) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Top-Center esports-style kill & major objective announcement banners */}
            <MobaAnnouncer
              events={recentEvents}
              localUid={mobaRift.localUid}
              localTeam={mobaRift.localTeam}
              isEn={isEn}
              top={Math.round(64 * hudScale + 8)}
              scale={Math.min(hudScale, viewport.w / 480)}
              killHeadline={getHeroKillHeadline}
            />

            {/* Bottom-Left Dedicated Player Vitals, Rage ("NỘ"), Energy, Stamina, Awaken & Forms Panel */}
            {!touchHud && <div
              data-testid="moba-p1-awaken-forms-bar"
              style={{
                bottom: bottomLeftOverlapsDock ? Math.round(138 * dockScale + 12) : 12,
                transform: `scale(${hudScale})`,
                transformOrigin: 'bottom left',
                borderColor: hudThemeFx.borderTint,
                boxShadow: `0 12px 32px rgba(0,0,0,0.9), ${hudThemeFx.glowShadow}`,
              }}
              className="fixed left-3 z-30 w-[min(296px,calc(100vw-24px))] pointer-events-auto overflow-hidden rounded-2xl border bg-[#070b15]/95 p-2.5 flex flex-col gap-2"
            >
              <div
                aria-hidden="true"
                className={`absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${hudThemeFx.hairline}`}
              />
              {/* Top Row: Portrait + Name + Form + Lv.X/16 + XP Bar */}
              <div className="flex items-center gap-2.5">
                <CharacterPortrait
                  id={hud.p1.characterId}
                  formId={hud.p1.formId}
                  isGear5={p1Gear5}
                  alt={getLocalizedFighterName(hud.p1.characterId, lang)}
                  className="w-11 h-11 rounded-xl border-2 border-amber-400/85 shrink-0 shadow"
                  imgClassName="w-full h-full object-cover object-[50%_15%]"
                />
                <div className="flex-1 min-w-0 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-1.5">
                    {/* The whole name in the first form; a short name and the form after a change. */}
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`font-black text-white ${hud.p1.formIndex > 0 ? 'text-xs shrink-0' : 'text-[12.5px] leading-tight line-clamp-2'}`}>
                        {hud.p1.formIndex > 0 ? getCallName(hud.p1.characterId, lang) : getShortFighterName(hud.p1.characterId, lang)}
                      </span>
                      {hud.p1.formIndex > 0 && (
                        <span className="rounded bg-amber-400/15 border border-amber-400/40 px-1.5 py-[0.5px] text-[9px] leading-tight font-impact uppercase tracking-wide text-amber-300 line-clamp-2">
                          {getLocalizedFormName(hud.p1.formId, hud.p1.formName, lang)}
                        </span>
                      )}
                    </div>
                    <span className="rounded-md border border-amber-300/75 bg-amber-500/20 px-1.5 py-[1px] font-mono-num text-[10px] font-black text-amber-200 shrink-0">
                      Lv.{localHero?.level ?? 1} / 16
                    </span>
                  </div>
                </div>
              </div>

              {/* Wide HP Bar + Cyan Shield Overlay */}
              <div className="flex flex-col gap-1">
                <div className="relative h-3 w-full rounded-full bg-slate-950 border border-slate-700 overflow-hidden flex">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-lime-300 transition-[width] duration-100"
                    style={{ width: `${p1HpFillPct}%` }}
                  />
                  {p1ShieldHp > 0 && (
                    <div
                      data-testid="moba-p1-shield-fill"
                      className="h-full bg-gradient-to-r from-cyan-400 to-sky-200 transition-[width] duration-100"
                      style={{ width: `${p1ShieldFillPct}%` }}
                    />
                  )}
                  <span className="absolute inset-0 flex items-center justify-center font-mono-num text-[9.5px] font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.98)] tabular-nums">
                    {Math.round(hud.p1.hp)} / {Math.round(hud.p1.maxHp)}
                    {p1ShieldHp > 0 ? ` (+${p1ShieldHp})` : ''}
                  </span>
                </div>

                {/* Dedicated Glowing RAGE Bar ("NỘ") directly underneath HP */}
                <div className="flex items-center gap-1.5">
                  <div
                    data-testid="moba-p1-rage-bar"
                    className="relative h-2.5 flex-1 rounded-full bg-slate-950 border border-amber-500/55 overflow-hidden shadow-[0_0_10px_rgba(245,158,11,0.28)]"
                  >
                    <div
                      className="h-full bg-gradient-to-r from-orange-600 via-amber-400 to-yellow-200 transition-[width] duration-100"
                      style={{ width: `${p1RagePct}%` }}
                    />
                    {/* 3-Segment Markers at 33% & 66% */}
                    <span
                      aria-hidden="true"
                      className="absolute top-0 bottom-0 left-[33.33%] w-[1.5px] bg-[#050814]/85"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute top-0 bottom-0 left-[66.66%] w-[1.5px] bg-[#050814]/85"
                    />
                  </div>
                  <span className="font-mono-num text-[9.5px] font-black text-amber-300 shrink-0 tabular-nums">
                    {isEn ? 'RAGE' : 'NỘ'} {Math.round(hud.p1.rage)}/300
                  </span>
                </div>

                {/* Compact Side-by-Side Energy (NL) & Stamina (STM) Bars */}
                <div className="grid grid-cols-2 gap-2 text-[8.5px] font-mono-num font-bold">
                  <div className="flex items-center gap-1.5">
                    <span className="text-violet-300 shrink-0">{isEn ? 'EN' : 'NL'}</span>
                    <div className="h-1.5 flex-1 rounded-full bg-slate-950 border border-violet-500/40 overflow-hidden">
                      <div className="h-full bg-violet-400 transition-[width] duration-100" style={{ width: `${p1EnPctLeft}%` }} />
                    </div>
                    <span className="text-violet-200 tabular-nums shrink-0">{Math.round(hud.p1.skillEnergy ?? 100)}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sky-300 shrink-0">STM</span>
                    <div className="h-1.5 flex-1 rounded-full bg-slate-950 border border-sky-500/40 overflow-hidden">
                      <div className="h-full bg-sky-400 transition-[width] duration-100" style={{ width: `${p1StamPctLeft}%` }} />
                    </div>
                    <span className="text-sky-200 tabular-nums shrink-0">{Math.round(hud.p1.stamina)}</span>
                  </div>
                </div>
                <PassiveMeter id={hud.p1.characterId} v={localHero?.passive} en={isEn} required={!!ultimateSpec(hud.p1.characterId,hud.p1.formIndex,hud.p1.subMode==='snakeman').requiredPassiveStacks}/>
                <TraitMeter id={hud.p1.characterId} v={localHero?.trait} en={isEn}/>
                <FollowUpBadge id={hud.p1.characterId} v={hud.p1.followUp} en={isEn}/>
                <TierEdgeMeter id={hud.p1.characterId} level={localHero?.level} items={localHero?.items} smite={localHero?.summonerSpellId==='smite'} en={isEn}/>
                {localHero && <RenownMeter hero={localHero} en={isEn}/>}
                <JungleStackMeter items={localHero?.items} stacks={localHero?.jungleStacks} en={isEn}/>
              </div>

              {/* Level / XP, Awaken bar, Forms [1..5] + Luffy Gear 4 Sub-Mode */}
              <div className="flex flex-col gap-1 pt-1 border-t border-white/10">
                <MobaProgressionHud
                  hero={localHero}
                  forms={p1Spec.forms}
                  activeTier={hud.p1.formIndex}
                  formKeyLabels={[b.p1_form1, b.p1_form2, b.p1_form3, b.p1_form4, b.p1_form5].map(k)}
                  awakenKeyLabel={k(b.p1_awaken)}
                  gear4SnakemanKeyLabel={k(b.p1_gear4_toggle)}
                  onTransform={onTransformP1}
                  onAwaken={onTriggerAwakenP1}
                  onGear4Snakeman={onToggleGear4SubMode}
                />
              </div>
            </div>}

            {/* Top-Right Compact Toolbar + Collapsible 5v5 Esports Roster & Live KDA Dock */}
            <div
              style={{ transform: `scale(${touchHud ? Math.max(1, hudScale) : hudScale})`, transformOrigin: 'top right', marginTop: topRow }}
              className={`fixed top-2.5 z-30 flex flex-col items-end gap-1.5 w-[258px] pointer-events-none ${touchHud ? 'right-[max(10px,env(safe-area-inset-right))]' : 'right-2.5'}`}
            >
              <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-stone-700/85 bg-[#070b15]/94 px-2 py-1 shadow-xl">
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="moba-scoreboard-tab-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setMobaScoreboardPinned((prev) => !prev);
                  }}
                  title={isEn ? 'Scoreboard & Team Gold [Tab]' : 'Soi Tổng Vàng 2 Đội & Bảng Điểm [Tab]'}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9.5px] font-black cursor-pointer ${
                    scoreboardOpen
                      ? 'border-amber-300 bg-amber-500/25 text-amber-100'
                      : 'border-amber-500/50 bg-[#0d1323] text-amber-200 hover:border-amber-300'
                  }`}
                >
                  <BarChart3 className={touchHud ? 'w-5 h-5' : 'w-3 h-3'} />
                  {!touchHud && <span>[TAB]</span>}
                </button>
                {!touchHud && <button
                  type="button"
                  tabIndex={-1}
                  data-testid="moba-roster-toggle-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setMobaRosterOpen((prev) => !(prev ?? rosterFits));
                  }}
                  title={isEn ? 'Toggle 5v5 KDA Roster' : 'Ẩn/Hiện Bảng Đội Hình 5v5'}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9.5px] font-black cursor-pointer ${
                    rosterVisible
                      ? 'border-amber-400/80 bg-amber-500/20 text-amber-200'
                      : 'border-stone-700 bg-[#0d1323] text-slate-300 hover:border-amber-400'
                  }`}
                >
                  <span>5v5</span>
                  {rosterVisible ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>}
                {settings.graphics.showFps && (
                  <span className={`font-mono-num text-[9.5px] font-bold mr-1 ${getHudFpsToneClass(hud.fps)}`}>
                    {hud.fps}
                  </span>
                )}
                {onlinePingMs > 0 && (
                  <span title={matchRegion && hud.onlineMode ? matchRegion : undefined} className={`font-mono-num text-[9.5px] font-bold mr-1 whitespace-nowrap ${getHudPingToneClass(onlinePingMs)}`}>
                    {matchRegion && matchRegion !== 'HOME' && hud.onlineMode ? matchRegion + ' ' : ''}{Math.round(onlinePingMs)}ms
                  </span>
                )}
                {!touchHud && <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenMoveList();
                  }}
                  aria-label={isEn ? 'Move List' : 'Bảng Chiêu'}
                  className="p-1 bg-[#0d1323] border border-stone-700 hover:border-amber-400 text-slate-200 rounded cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                </button>}
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleMute();
                  }}
                  aria-label={hud.muted ? (isEn ? 'Unmute (M)' : 'Bật tiếng (M)') : isEn ? 'Mute (M)' : 'Tắt tiếng (M)'}
                  className="p-1 bg-[#0d1323] border border-stone-700 hover:border-amber-400 text-slate-200 rounded cursor-pointer"
                >
                  {hud.muted ? <VolumeX className={toolIcon} /> : <Volume2 className={toolIcon} />}
                </button>
                {onOpenSettings && !touchHud && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onOpenSettings();
                    }}
                    aria-label={isEn ? 'System Settings' : 'Cài Đặt Hệ Thống'}
                    className="p-1 bg-[#0d1323] border border-stone-700 hover:border-amber-400 text-slate-200 rounded cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onPause();
                  }}
                  aria-label={isEn ? 'Pause Game (Esc)' : 'Tạm Dừng (Esc)'}
                  className="p-1 bg-[#0d1323] border border-stone-700 hover:border-amber-400 text-slate-200 rounded cursor-pointer"
                >
                  <Pause className={toolIcon} />
                </button>
              </div>

              {/* Collapsible 5v5 Live Roster & KDA Panel */}
              {rosterVisible && (
                <div
                  data-testid="moba-esports-roster"
                  style={{
                    maxHeight: `calc((100vh - 150px) / ${hudScale})`,
                    borderColor: hudThemeFx.borderTint,
                    boxShadow: `0 12px 32px rgba(0,0,0,0.9), ${hudThemeFx.glowShadow}`,
                  }}
                  className="pointer-events-auto relative w-[258px] rounded-xl border bg-[#060b17]/95 p-2 flex flex-col gap-2 overflow-y-auto"
                >
                <div
                  aria-hidden="true"
                  className={`h-[2px] -mx-2 -mt-2 mb-0.5 shrink-0 bg-gradient-to-r ${hudThemeFx.hairline}`}
                />
                {/* ALLY TEAM */}
                <div className="flex flex-col gap-1">
                  <div className={`flex items-center justify-between text-[9.5px] font-impact uppercase tracking-wider ${onBlueSide ? 'text-cyan-300' : 'text-rose-300'}`}>
                    <span>
                      ⚓ {isEn ? 'ALLIES' : 'ĐỒNG ĐỘI'} ({sideName(onBlueSide)})
                    </span>
                    <span className="font-mono-num text-[9px] text-slate-400">
                      {isEn ? 'Click to peek' : 'Bấm để soi'}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    {allyHeroes.map((hero) => (
                      <RosterHeroRow
                        key={hero.uid} hero={hero} short={rosterShort} isAllyTeam isSelf={hero.uid === mobaRift.localUid}
                        isEn={isEn} lang={lang} onPeek={handleRosterPeek}
                      />
                    ))}
                  </div>
                </div>

                {/* ENEMY TEAM */}
                <div className="flex flex-col gap-1 pt-1.5 border-t border-white/10">
                  <div className={`flex items-center justify-between text-[9.5px] font-impact uppercase tracking-wider ${onBlueSide ? 'text-rose-300' : 'text-cyan-300'}`}>
                    <span>
                      🏴‍☠️ {isEn ? 'ENEMIES' : 'ĐỐI THỦ'} ({sideName(!onBlueSide)})
                    </span>
                    <span className={`font-mono-num text-[9px] ${onBlueSide ? 'text-rose-200/80' : 'text-cyan-200/80'}`}>
                      K/D/A · G
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    {enemyHeroes.map((hero) => (
                      <RosterHeroRow
                        key={hero.uid} hero={hero} short={rosterShort} isAllyTeam={false} isSelf={hero.uid === mobaRift.localUid}
                        isEn={isEn} lang={lang} onPeek={handleRosterPeek}
                      />
                    ))}
                  </div>
                </div>
                </div>
              )}

              {/* Floating Active Surrender Vote Prompt */}
              {activeSurrender && !scoreboardOpen && (
                <div
                  data-testid="moba-surrender-prompt"
                  className="pointer-events-auto w-full rounded-xl border border-amber-400/85 bg-[#1a0d16]/95 p-2 shadow-2xl"
                >
                  <div className="text-[10px] font-black text-amber-200">
                    🏳️{' '}
                    {isEn
                      ? `Surrender (${activeSurrender.yesUids.length}/${activeSurrender.requiredVotes}) · ${Math.ceil(activeSurrender.secondsRemaining)}s`
                      : `Đầu Hàng (${activeSurrender.yesUids.length}/${activeSurrender.requiredVotes}) · ${Math.ceil(activeSurrender.secondsRemaining)}s`}
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => onMobaSurrender?.('yes')}
                      className="flex-1 rounded bg-emerald-600 py-1 text-[10px] font-black text-white hover:bg-emerald-500 cursor-pointer"
                    >
                      {isEn ? 'Yes' : 'Đồng ý'}
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => onMobaSurrender?.('no')}
                      className="flex-1 rounded bg-rose-600 py-1 text-[10px] font-black text-white hover:bg-rose-500 cursor-pointer"
                    >
                      {isEn ? 'No' : 'Từ chối'}
                    </button>
                  </div>
                </div>
              )}

              <TeamVoiceChatWidget
                variant="compact"
                forceShow={Boolean(hud.onlineMode)}
                className="pointer-events-auto"
              />
            </div>

            {/* Centered Respawn Countdown Overlay when !localHero.alive */}
            {localHero && !localHero.alive && (
              <div
                data-testid="moba-rift-respawn-overlay"
                className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-40 pointer-events-none w-[88vw] max-w-[340px]"
              >
                <div className="rounded-2xl border-2 border-amber-400/90 bg-gradient-to-b from-[#2a0914]/96 via-[#150814]/96 to-[#080c18]/96 px-5 py-4 text-center shadow-[0_16px_48px_rgba(0,0,0,0.92)]">
                  <div className="text-xs font-black uppercase tracking-[0.16em] text-amber-300">
                    {isEn ? '⏳ RESPAWNING AT FOUNTAIN' : '⏳ ĐANG HỒI SINH TẠI BỆ ĐÁ CỔ'}
                  </div>
                  <div className="mt-1.5 font-mono-num text-5xl font-black text-amber-300 tabular-nums">
                    {Math.max(1, Math.ceil(localHero.respawnSec))}s
                  </div>
                  <div className="mt-2 pt-2 border-t border-white/15 flex items-center justify-center gap-3 font-mono-num text-xs font-bold text-slate-200">
                    <span>
                      K/D/A: {localHero.kills}/{localHero.deaths}/{localHero.assists}
                    </span>
                    <span>·</span>
                    <span>{localHero.cs} CS</span>
                    <span>·</span>
                    <span className="text-amber-300">{Math.floor(localHero.gold)}G</span>
                  </div>
                </div>
              </div>
            )}

            {/* Bottom-Center 6s Recall Channel Progress Bar */}
            {localHero && localHero.recalling && (() => {
              const totalSec = MOBA_MAP_CONFIG.economy.recallChannelSec;
              const remSec = Math.max(0, localHero.recallRemainingSec);
              const pct = Math.max(0, Math.min(100, ((totalSec - remSec) / Math.max(1, totalSec)) * 100));
              return (
                <div
                  data-testid="moba-rift-recall-bar"
                  className="fixed bottom-52 left-1/2 -translate-x-1/2 z-40 w-[270px] rounded-xl border-2 border-cyan-300/85 bg-[#061224]/95 px-3 py-2 shadow-[0_0_24px_rgba(34,211,238,0.45)] pointer-events-auto"
                >
                  <div className="flex items-center justify-between text-[11px] font-black text-cyan-200">
                    <span>🌀 {isEn ? 'Recalling to Base [B]' : 'Đang Biến Về [B]'}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-amber-300">{remSec.toFixed(1)}s</span>
                      {onMobaRecall && (
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={() => onMobaRecall(true)}
                          className="rounded border border-rose-400/70 bg-rose-950/80 px-1.5 py-[1px] text-[9px] text-rose-200 hover:bg-rose-600 cursor-pointer"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-1.5 h-2 w-full rounded-full bg-slate-950 border border-cyan-500/40 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-400 via-sky-300 to-amber-300 transition-[width] duration-75"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })()}

            {/* Hold [Tab] Full 6-Player Scoreboard + Surrender Vote */}
            {scoreboardOpen && (
              <MobaRiftScoreboardOverlay
                mobaRift={mobaRift}
                isEn={isEn}
                lang={lang}
                touch={touchHud}
                short={viewport.h < 800}
                onClose={() => {
                  setMobaTabHeld(false);
                  setMobaScoreboardPinned(false);
                }}
                onSurrenderVote={onMobaSurrender}
              />
            )}

            {/* Fallback inline MOBA 6-slot Shop when onOpenMobaShop isn't supplied */}
            {!onOpenMobaShop && mobaShopOpen && (
              <TacticalRoundShopModal
                open={mobaShopOpen}
                mobaMode
                mobaHeroId={localHero?.fighterId}
                mobaFormIndex={localHero?.formIndex}
                mobaSnake={localHero?.subMode==='snakeman'}
                mobaHaste={localHero?.hastePct}
                mobaGold={localHero?.gold ?? 0}
                mobaItems={localHero?.items ?? []}
                mobaInBase={mobaRift.inBase}
                mobaAllowRemoteShop={Boolean(mobaExt.allowRemoteShop)}
                mobaMapTheme={mobaExt.mapTheme}
                onBuyMobaItem={onMobaShopBuy}
                onCloseAndFight={() => setMobaShopOpen(false)}
              />
            )}
          </>
        );
      })()}

      {/* 1VS1 LUÂN PHIÊN 3 TƯỚNG (KIỂU 1 SOLO 3T & KIỂU 2 PHÒNG 3 NGƯỜI [V]) LIVE ROSTER & TAG-IN OVERLAY */}
      {!hud.cinematic?.active && !isMobaRift && hud.relayDuel && (() => {
        const rd = hud.relayDuel;
        const localTeam: 1 | 2 = rd.localTeam ?? 1;
        const enemyTeam: 1 | 2 = localTeam === 1 ? 2 : 1;
        const myActiveSlot = localTeam === 1 ? rd.team1ActiveSlot : rd.team2ActiveSlot;
        const enemyActiveSlot = enemyTeam === 1 ? rd.team1ActiveSlot : rd.team2ActiveSlot;
        const myMembers = rd.members
          .filter((m) => m.team === localTeam)
          .sort((a, b) => a.slot - b.slot);
        const enemyMembers = rd.members
          .filter((m) => m.team === enemyTeam)
          .sort((a, b) => a.slot - b.slot);
        const isTeamRelayMode = rd.mode === 'RANKED_1V1_TEAM_RELAY';
        const rawPendingList =
          rd.pendingTagRequestsByTeam?.[localTeam] ??
          (rd.pendingTagByTeam?.[localTeam] ? [rd.pendingTagByTeam[localTeam]!] : []);
        const validPendingReqs = rawPendingList
          .filter((r) => r.expiresAtMs > Date.now())
          .slice(0, 2);
        const myOwnPendingReq = validPendingReqs.find(
          (r) =>
            (rd.localUid && r.requesterUid === rd.localUid) ||
            (rd.localSlot && r.requesterSlot === rd.localSlot)
        );
        const isRequesterMe = Boolean(myOwnPendingReq);
        const myOwnPendingSecLeft = myOwnPendingReq
          ? Math.max(1, Math.ceil((myOwnPendingReq.expiresAtMs - Date.now()) / 1000))
          : 0;
        const swapCd = Math.max(0, rd.swapCooldownSecByTeam?.[localTeam] ?? 0);
        const localIsActive = rd.localIsActive !== false;
        const localAlive = rd.localAlive !== false;
        const showSwapNotice = Boolean(
          rd.lastSwapNotice && Date.now() - rd.lastSwapNotice.atMs <= 3400
        );

        const renderMiniSlot = (
          m: (typeof rd.members)[number],
          isActive: boolean,
          isAlly: boolean
        ) => {
          const hpPct = Math.max(0, Math.min(100, (m.hp / Math.max(1, m.maxHp)) * 100));
          const isMe = Boolean(
            (rd.localUid && m.uid === rd.localUid && isTeamRelayMode) ||
              (rd.localSlot && m.slot === rd.localSlot && isTeamRelayMode)
          );
          return (
            <div
              key={`${m.team}-${m.slot}-${m.fighterId}`}
              className={`flex items-center gap-1 rounded-lg border px-1.5 py-0.5 transition-all ${
                !m.alive
                  ? 'border-slate-700/80 bg-slate-950/80 opacity-45 grayscale'
                  : isActive
                    ? isAlly
                      ? 'border-amber-300 bg-amber-500/20 shadow-[0_0_12px_rgba(251,191,36,0.4)]'
                      : 'border-rose-400 bg-rose-500/20 shadow-[0_0_12px_rgba(244,63,94,0.35)]'
                    : 'border-white/15 bg-[#070c1a]/90'
              }`}
            >
              <CharacterPortrait
                id={m.fighterId}
                alt={m.username}
                className="w-6 h-6 rounded-md border border-slate-900 shrink-0"
                imgClassName="w-full h-full object-cover object-[50%_15%]"
              />
              <div className={`flex flex-col ${touchHud ? 'w-[40px]' : 'min-w-[46px] max-w-[66px]'}`}>
                {(!touchHud || isMe) && <span className="truncate text-[8.5px] font-black text-white leading-tight">
                  {isMe ? (isEn ? 'YOU' : 'BẠN') : getLocalizedFighterName(m.fighterId, lang)}
                </span>}
                <div className="mt-0.5 h-1.5 w-full rounded-full bg-slate-950 border border-white/10 overflow-hidden">
                  <div
                    className={`h-full transition-[width] duration-150 ${
                      !m.alive
                        ? 'bg-slate-600'
                        : isAlly
                          ? 'bg-gradient-to-r from-emerald-400 to-cyan-300'
                          : 'bg-gradient-to-r from-rose-500 to-orange-400'
                    }`}
                    style={{ width: `${m.alive ? hpPct : 0}%` }}
                  />
                </div>
              </div>
              {!m.alive ? (
                <span className="text-[8px] font-black text-rose-400">KO</span>
              ) : isActive ? (
                <span className="text-[8px] font-black text-amber-300">⚔️</span>
              ) : null}
            </div>
          );
        };

        return (
          <>
            {/* Compact Top-Center 3v3 Relay Team Strip */}
            <div
              data-testid="relay-duel-roster-strip"
              style={{
                top: upright ? 194 : Math.round(136 * hudScale + 8),
                transform: `translateX(-50%) scale(${hudScale})`,
                transformOrigin: 'top center',
              }}
              className="fixed left-1/2 z-30 pointer-events-none flex flex-col items-center gap-1 max-w-[96vw]"
            >
              {/* One team per row, so the strip fits between the two hero panels. */}
              <div className="flex flex-col items-center gap-1 rounded-2xl border border-amber-400/50 bg-[#060b18]/92 px-2 py-1 shadow-[0_8px_24px_rgba(0,0,0,0.82)] backdrop-blur-md">
                {!touchHud && <span className="font-impact text-[9px] font-black uppercase tracking-wider text-cyan-200 whitespace-nowrap leading-tight">
                  {isTeamRelayMode
                    ? isEn ? `3P RELAY [${k(b.p1_tag)}] · ∞` : `3N LUÂN PHIÊN [${k(b.p1_tag)}] · ∞`
                    : isEn ? '1V1 3-HERO · ∞' : '1V1 3 TƯỚNG · ∞'}
                </span>}
                <div className="flex items-center gap-1">
                  {myMembers.map((m) => renderMiniSlot(m, m.slot === myActiveSlot, true))}
                </div>
                <div className="flex items-center gap-1">
                  {enemyMembers.map((m) => renderMiniSlot(m, m.slot === enemyActiveSlot, false))}
                </div>
              </div>

              {/* Swap Confirmation Flash */}
              {showSwapNotice && rd.lastSwapNotice && (
                <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/85 bg-gradient-to-r from-[#1f1407]/95 via-[#0d162c]/95 to-[#1f1407]/95 px-3 py-1 text-[11px] font-black text-amber-100 shadow-[0_0_20px_rgba(251,191,36,0.45)]">
                  <Zap className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>
                    {rd.lastSwapNotice.reason === 'ko_auto'
                      ? isEn
                        ? `${rd.lastSwapNotice.inName} tagged in after KO!`
                        : `⚡ ${rd.lastSwapNotice.inName} ra sân tiếp chiến!`
                      : isEn
                        ? `${rd.lastSwapNotice.outName} ⇄ ${rd.lastSwapNotice.inName} swapped!`
                        : `🔄 ${rd.lastSwapNotice.outName} ⇄ ${rd.lastSwapNotice.inName} đã đổi người!`}
                  </span>
                </div>
              )}

              {/* Active Fighter Incoming Tag-In Request Prompts: one swap key per requester */}
              {isTeamRelayMode && localIsActive && validPendingReqs.length > 0 && (
                <div
                  data-testid="relay-incoming-tag-request"
                  className="pointer-events-auto mt-1 flex flex-col items-center gap-1.5"
                >
                  {validPendingReqs.map((req, reqIdx) => {
                    const idx = (reqIdx === 1 ? 1 : 0) as 0 | 1;
                    const keyLabel = k(idx === 0 ? b.p1_tag : b.p1_tag_alt);
                    const secLeft = Math.max(
                      1,
                      Math.ceil((req.expiresAtMs - Date.now()) / 1000)
                    );
                    return (
                      <div
                        key={`${req.requesterUid}-${idx}`}
                        className={`flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border-2 px-4 py-2 shadow-[0_0_28px_rgba(251,191,36,0.55)] animate-pulse ${
                          idx === 0
                            ? 'border-amber-300 bg-gradient-to-r from-[#2e1026]/96 via-[#141735]/96 to-[#291a08]/96'
                            : 'border-cyan-300 bg-gradient-to-r from-[#0a2334]/96 via-[#131736]/96 to-[#231032]/96'
                        }`}
                      >
                        <CharacterPortrait
                          id={req.requesterFighterId}
                          alt={req.requesterName}
                          className={`w-9 h-9 rounded-xl border-2 shrink-0 ${
                            idx === 0 ? 'border-amber-300' : 'border-cyan-300'
                          }`}
                          imgClassName="w-full h-full object-cover object-[50%_15%]"
                        />
                        <div className="flex flex-col">
                          <span
                            className={`text-xs font-black uppercase tracking-wide ${
                              idx === 0 ? 'text-amber-200' : 'text-cyan-200'
                            }`}
                          >
                            ⚡ #{idx + 1}{' '}
                            {isEn
                              ? `${req.requesterName} wants to tag in! (${secLeft}s)`
                              : `${req.requesterName} muốn vào thay! (${secLeft}s)`}
                          </span>
                          <span className="text-[10.5px] font-bold text-slate-200">
                            {touchHud
                              ? isEn
                                ? 'Tap ACCEPT to let them in!'
                                : 'Chạm ĐỒNG Ý để đồng đội vào sân!'
                              : isEn
                                ? `Press [${keyLabel}] to ACCEPT Requester #${idx + 1}!`
                                : `Nhấn phím [${keyLabel}] để ĐỒNG Ý đổi người #${idx + 1}!`}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            tabIndex={-1}
                            data-testid={`relay-accept-tag-btn-${idx}`}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              onTriggerRelayTagV?.(idx);
                            }}
                            className={`rounded-xl border border-yellow-100 px-3 py-1.5 text-xs font-black text-stone-950 shadow cursor-pointer hover:brightness-110 ${
                              idx === 0
                                ? 'bg-gradient-to-r from-emerald-400 via-teal-300 to-amber-300'
                                : 'bg-gradient-to-r from-cyan-300 via-sky-300 to-indigo-300'
                            }`}
                          >
                            ✅ {isEn ? 'ACCEPT' : 'ĐỒNG Ý'}{touchHud ? '' : ` [${keyLabel}]`}
                          </button>
                          <button
                            type="button"
                            tabIndex={-1}
                            data-testid={`relay-decline-tag-btn-${idx}`}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              onDeclineRelayTag?.(idx);
                            }}
                            className="rounded-xl border border-rose-400/70 bg-rose-950/85 px-2.5 py-1.5 text-xs font-black text-rose-200 hover:bg-rose-800 cursor-pointer"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Benched Teammate Dock (Style 2: Spectating & Requesting [V]) */}
            {isTeamRelayMode && !localIsActive && (
              <div
                data-testid="relay-benched-dock"
                className="fixed bottom-28 left-1/2 -translate-x-1/2 z-40 pointer-events-auto flex flex-col items-center gap-1.5 rounded-2xl border-2 border-pink-400/80 bg-[#0c0d21]/95 px-4 py-2.5 shadow-[0_12px_36px_rgba(236,72,153,0.38)] backdrop-blur-md"
              >
                <span className="text-[11px] font-black uppercase tracking-wider text-pink-200">
                  {localAlive
                    ? isEn
                      ? '👀 SPECTATING TEAMMATE · WAITING ON BENCH'
                      : '👀 ĐANG THEO DÕI ĐỒNG ĐỘI THI ĐẤU · HÀNG CHỜ'
                    : isEn
                      ? '💀 YOUR HERO IS KO · CHEERING TEAMMATES'
                      : '💀 TƯỚNG CỦA BẠN ĐÃ HẾT HP · CỔ VŨ ĐỒNG ĐỘI'}
                </span>
                {localAlive && (
                  <button
                    type="button"
                    tabIndex={-1}
                    disabled={isRequesterMe || swapCd > 0.1}
                    data-testid="relay-request-tag-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onTriggerRelayTagV?.();
                    }}
                    className={`inline-flex items-center gap-2 rounded-xl px-5 py-2 text-xs sm:text-sm font-black uppercase tracking-wider transition-all ${
                      isRequesterMe
                        ? 'border border-amber-300/75 bg-amber-500/20 text-amber-200 cursor-wait'
                        : swapCd > 0.1
                          ? 'border border-slate-700 bg-slate-900 text-slate-400 cursor-not-allowed'
                          : 'border border-yellow-100 bg-gradient-to-r from-amber-300 via-pink-400 to-fuchsia-500 text-stone-950 shadow-[0_0_24px_rgba(236,72,153,0.55)] hover:brightness-110 active:scale-95 cursor-pointer'
                    }`}
                  >
                    <Zap className="w-4 h-4 fill-current shrink-0" />
                    <span>
                      {isRequesterMe
                        ? isEn
                          ? `⏳ REQUESTED · WAITING ACCEPT (${myOwnPendingSecLeft}s)...`
                          : `⏳ ĐÃ GỬI YÊU CẦU · CHỜ ĐỒNG Ý (${myOwnPendingSecLeft}s)...`
                        : swapCd > 0.1
                          ? isEn
                            ? `COOLDOWN ${swapCd.toFixed(1)}s`
                            : `CHỜ ĐỔI NGƯỜI ${swapCd.toFixed(1)}s`
                          : isEn
                            ? `⚡ REQUEST TAG-IN${touchHud ? '' : ` [${k(b.p1_tag)}]`}`
                            : `⚡ YÊU CẦU VÀO THAY${touchHud ? '' : ` [${k(b.p1_tag)}]`}`}
                    </span>
                  </button>
                )}
              </div>
            )}
          </>
        );
      })()}

      {/* TOP HUD CLUSTER (Standard 1v1 / 2v2 / Boss Raid / 3v3 Offline — Hidden during Ultimate Letterbox or Grand Line Rift MOBA) */}
      {!hud.cinematic?.active && !isMobaRift && (
        <div
          style={
            hudScale < 0.99
              ? {
                  transform: `scale(${hudScale})`,
                  transformOrigin: 'top center',
                  width: `${(100 / hudScale).toFixed(2)}%`,
                  marginLeft: `${(-(100 / hudScale - 100) / 2).toFixed(2)}%`,
                }
              : undefined
          }
          className={`flex items-start justify-between px-4 pt-3 gap-2 ${upright ? 'tt-up' : ''}`}
        >
          <div className="flex flex-col items-start gap-1.5 min-w-0">
            <FighterStatusCluster
              f={hud.p1}
              align="left"
              isTraining={isTraining}
              freeMeter={freeMeter}
              flagship={flagshipHud}
              shipStatusPills={p1ShipStatusPills}
              onFireFlagship={onFireFlagshipP1}
              onTransform={touchHud ? undefined : onTransformP1}
              onTriggerAwaken={onTriggerAwakenP1}
              onCallAssist={touchHud ? undefined : onCallAssistP1}
              onTagSwitch={touchHud ? undefined : onTagSwitchP1}
              onHighSpeedChase={onHighSpeedChaseP1}
              onToggleSubMode={onToggleGear4SubMode}
            />
            <TeamVoiceChatWidget
              variant="compact"
              forceShow={Boolean(hud.onlineMode)}
              className="pl-2 pointer-events-auto"
            />
          </div>

          {/* Center Ascending Unlimited Match Clock (MM:SS · ∞) + Win-Rule Pill + Stage & FPS Readout */}
          <div className="tt-clock flex flex-col items-center shrink-0">
            <div className="relative flex flex-col items-center justify-center min-w-[104px] px-3 py-1.5 rounded-2xl bg-[#070b15]/96 border border-amber-400/75 shadow-[0_6px_20px_rgba(3,5,11,0.68)]">
              <div className="flex items-center gap-1 leading-none">
                <span className="text-[8px] font-impact uppercase tracking-[0.18em] text-amber-300 whitespace-nowrap">
                  {isTraining ? 'LAB' : `RND ${hud.roundNumber}`}
                </span>
                {isUnlimitedTime && !isTraining && (
                  <span
                    data-testid="unlimited-time-badge"
                    title={isEn ? 'Unlimited Match Time' : 'Không Giới Hạn Thời Gian'}
                    className="inline-flex items-center justify-center rounded-full border border-cyan-300/65 bg-cyan-950/90 px-1.5 py-[1px] font-mono-num text-[9.5px] font-black text-cyan-200 leading-none"
                  >
                    ∞
                  </span>
                )}
              </div>
              <div className="flex items-baseline justify-center gap-1 mt-0.5 leading-none">
                <span
                  className="font-mono-num text-xl sm:text-[22px] font-black tracking-wider text-white tabular-nums leading-none"
                  data-testid="round-timer"
                >
                  {isTraining ? '∞' : formatMatchClockMMSS(hud.roundTimer)}
                </span>
              </div>
            </div>

            <div
              data-testid="match-win-rule-pill"
              className={`mt-1 inline-flex items-center rounded-full border px-2 py-[2px] text-[9px] font-black uppercase tracking-wide leading-none whitespace-nowrap shadow-[0_2px_8px_rgba(0,0,0,0.7)] ${
                tacticalBattlefield?.active
                  ? 'border-cyan-400/60 bg-[#071526] text-cyan-200'
                  : 'border-amber-400/60 bg-[#1a1106] text-amber-200'
              }`}
            >
              {tacticalBattlefield?.active
                ? isEn
                  ? '🏰 Destroy Nexus'
                  : '🏰 Phá Trụ Chính'
                : isTraining
                  ? isEn
                    ? '🧪 Free Training'
                    : '🧪 Tập Luyện Tự Do'
                  : isEn
                    ? '⚔️ KO to Win'
                    : '⚔️ Hết HP Là Thắng'}
            </div>

            <div className="flex items-center gap-1.5 mt-1 text-[10px] font-mono-num text-slate-200 leading-none whitespace-nowrap drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] tabular-nums">
              {/* A phone held sideways has no room for the map's name above the buttons. */}
              <span data-testid="active-stage-label" className="lp:hidden">{stageLabel(hud.stage)}</span>
              <span aria-hidden="true" className="text-slate-500 lp:hidden">·</span>
              <span data-testid="match-format-label" className="lp:hidden">{activeCombatBucket === '2v2' ? '2V2' : hud.teamFormat.toUpperCase()}</span>
              {settings.graphics.showFps && (
                <>
                  <span aria-hidden="true" className="text-slate-500 lp:hidden">·</span>
                  <span data-testid="fps-counter" className={getHudFpsToneClass(hud.fps)}>
                    {hud.fps} FPS
                  </span>
                </>
              )}
              {hud.onlineMode && onlinePingMs > 0 && (
                <>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span
                    data-testid="combat-live-ping"
                    className={`font-bold ${getHudPingToneClass(onlinePingMs)}`}
                  >
                    {matchRegion && hud.onlineMode ? matchRegion + ' · ' : ''}{Math.round(onlinePingMs)}ms
                  </span>
                </>
              )}
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5 mt-1">
              {/* A phone has no keys to look up. */}
              {!touchHud && <>
              <button
                type="button"
                tabIndex={-1}
                data-testid="combat-guide-toggle-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setCombatGuideOpen((p) => !p);
                }}
                title={isEn ? 'Interactive Map & Key Guide' : 'Hướng Dẫn Nút & Luật Map'}
                className="inline-flex items-center gap-1 px-2 py-1 bg-[#0d1323]/85 border border-amber-400/65 hover:bg-amber-400 hover:text-stone-950 text-amber-200 text-[10px] font-black rounded-md cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{isEn ? 'Guide' : 'Hướng Dẫn'}</span>
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenMoveList();
                }}
                aria-label={isEn ? 'Move List & Details (Tab)' : 'Bảng Chiêu & Thông Tin (Tab)'}
                title={isEn ? 'Move List & Details (Tab)' : 'Bảng Chiêu & Thông Tin (Tab)'}
                className="inline-flex items-center gap-1 px-1.5 py-1 bg-[#0d1323]/85 border border-stone-700 hover:border-amber-400 text-slate-200 hover:text-amber-300 rounded-md cursor-pointer text-[9.5px] font-mono-num font-bold"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>[TAB]</span>
              </button>
              </>}
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                aria-label={hud.muted ? (isEn ? 'Unmute (M)' : 'Bật Âm Thanh (M)') : isEn ? 'Mute (M)' : 'Tắt Âm Thanh (M)'}
                title={hud.muted ? (isEn ? 'Unmute (M)' : 'Bật Âm Thanh (M)') : isEn ? 'Mute (M)' : 'Tắt Âm Thanh (M)'}
                className={`${touchHud ? 'p-2.5' : 'p-1.5'} bg-[#0d1323]/85 border border-stone-700 hover:border-amber-400 text-slate-200 hover:text-amber-300 rounded-md cursor-pointer`}
              >
                {hud.muted ? <VolumeX className={toolIcon} /> : <Volume2 className={toolIcon} />}
              </button>
              {onToggleVideoRecord && !touchHud && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleVideoRecord();
                  }}
                  aria-label={isEn ? 'Record Cinematic Video [F9]' : 'Quay Video Chiến Đấu [F9]'}
                  title={isEn ? 'Record / Stop WebM Video [F9]' : 'Quay / Dừng lưu video WebM [F9]'}
                  className={`px-2 py-1 border rounded-md text-[10px] font-mono-num font-bold cursor-pointer flex items-center gap-1 ${
                    hud.isRecordingVideo
                      ? 'bg-red-700/90 border-rose-300 text-white'
                      : 'bg-[#0d1323]/85 border-stone-700 hover:border-rose-400 text-slate-200 hover:text-rose-300'
                  }`}
                >
                  <Film className="w-3 h-3" />
                  <span>{hud.isRecordingVideo ? `REC [${k(b.sys_record)}]` : `[${k(b.sys_record)}]`}</span>
                </button>
              )}
              {onOpenSettings && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenSettings();
                  }}
                  aria-label={isEn ? 'System Settings' : 'Cài Đặt Hệ Thống'}
                  title={isEn ? 'Settings & Hotkeys' : 'Cài Đặt & Phím Tắt'}
                  className={`${touchHud ? 'p-2.5' : 'p-1.5'} bg-[#0d1323]/85 border border-stone-700 hover:border-amber-400 text-slate-200 hover:text-amber-300 rounded-md cursor-pointer`}
                >
                  <Settings className={toolIcon} />
                </button>
              )}
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPause();
                }}
                aria-label={isEn ? 'Pause Game (Esc)' : 'Tạm Dừng Trận (Esc)'}
                title={isEn ? 'Pause Game (Esc)' : 'Tạm Dừng Trận (Esc)'}
                className={`${touchHud ? 'p-2.5' : 'p-1.5'} bg-[#0d1323]/85 border border-stone-700 hover:border-amber-400 text-slate-200 hover:text-amber-300 rounded-md cursor-pointer`}
              >
                <Pause className={toolIcon} />
              </button>
            </div>
          </div>

          <FighterStatusCluster
            f={hud.p2}
            align="right"
            isTraining={isTraining}
            flagship={p2FlagshipHud}
            shipStatusPills={p2ShipStatusPills}
          />
        </div>
      )}

      {/* CO-OP BOSS RAID 3-PHASE HP BAR & LIVE DPS BOARD */}
      {hud.bossRaidHud && !hud.cinematic?.active && (
        <div className="tt-bar tt-raid fixed top-28 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 w-[92vw] max-w-2xl pointer-events-none">
          <div className="tt-box w-full bg-[#070b15]/94 border border-purple-500/75 rounded-xl px-4 py-2 shadow-xl overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold min-w-0">
              <span className="flex items-center gap-1.5 text-purple-300 min-w-0">
                <Crown className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="truncate">
                  {getLocalizedFightText(hud.bossRaidHud.bossName, lang)} · PHASE {hud.bossRaidHud.phase}/3
                </span>
              </span>
              <span className="text-amber-300 font-mono-num shrink-0">
                {Math.round(hud.bossRaidHud.hp)} / {hud.bossRaidHud.maxHp} ·{' '}
                {getLocalizedFightText(hud.bossRaidHud.actionLabel, lang)}
              </span>
            </div>
            <div className="relative w-full h-3 bg-slate-950 border border-slate-800 rounded overflow-hidden mt-1">
              <div
                className="h-full bg-purple-600"
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(100, (hud.bossRaidHud.hp / Math.max(1, hud.bossRaidHud.maxHp)) * 100)
                  )}%`,
                }}
              />
            </div>
            <div className="tt-dps flex flex-wrap items-center justify-between gap-2 mt-1.5 text-[11px] text-slate-300 tabular-nums">
              {hud.bossRaidHud.dpsBoard.map((entry, idx) => (
                <span key={entry.uid}>
                  #{idx + 1} <PlayerTag name={entry.username} />:{' '}
                  <strong className="text-amber-300">{Math.round(entry.damage)} DMG</strong>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2V2 & 3V3 TWIN-STRONGHOLD TOP BAR & LIVE TACTICAL MINI-MAP RADAR */}
      {!isMobaRift && tacticalBattlefield?.active && !hud.cinematic?.active && (
        <>
          <TacticalStrongholdTopBar tactical={tacticalBattlefield} isEn={isEn} room={heroPanelGap} />
          <TacticalMinimapRadar
            tactical={tacticalBattlefield}
            isEn={isEn}
            p1CharacterId={hud.p1.characterId}
            p2CharacterId={hud.p2.characterId}
            touch={touchHud}
            onPeekMobaMap={onPeekMobaMap}
          />
          {p1RespawnSec > 0 && (() => {
            const rStats = tacticalBattlefield.mobaStats;
            const rKills = Math.max(0, Math.round(rStats?.p1Kills ?? 0));
            const rDeaths = Math.max(0, Math.round(rStats?.p1Deaths ?? 0));
            const rAssists = Math.max(0, Math.round(rStats?.p1Assists ?? 0));
            const rMinions = Math.max(0, Math.round(tacticalBattlefield.p1MinionKills ?? 0));
            const rTowers = Math.max(
              0,
              Math.round(
                rStats?.p1TowersDestroyed ??
                  (tacticalBattlefield.mobaTowers
                    ? tacticalBattlefield.mobaTowers.filter((t) => t.team === 2 && !t.alive).length
                    : 0)
              )
            );
            return (
              <div
                data-testid="moba-respawn-overlay"
                className="fixed top-[242px] sm:top-[248px] left-1/2 -translate-x-1/2 z-30 pointer-events-none w-[90vw] max-w-[360px]"
              >
                <div className="rounded-2xl border-2 border-amber-400/90 bg-gradient-to-b from-[#2a0914] via-[#150814] to-[#080c18] px-4 py-3 text-center shadow-[0_14px_38px_rgba(0,0,0,0.92),0_0_26px_rgba(244,63,94,0.42)]">
                  <div className="text-[11px] font-black uppercase tracking-[0.14em] text-amber-300 leading-tight">
                    {isEn
                      ? '⏳ RESPAWNING AT MAIN BASE'
                      : '⏳ ĐANG HỒI SINH TẠI NHÀ CHÍNH'}
                  </div>
                  <div className="mt-1 font-mono-num text-4xl font-black text-white tabular-nums leading-none drop-shadow-[0_2px_12px_rgba(251,191,36,0.55)]">
                    <span className="text-amber-300">{Math.ceil(p1RespawnSec)}s</span>
                  </div>
                  <div className="mt-2 pt-1.5 border-t border-rose-400/35 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[10.5px] font-mono-num font-bold text-slate-200 tabular-nums">
                    <span>
                      K/D/A:{' '}
                      <strong className="text-cyan-300">{rKills}</strong>/
                      <strong className="text-rose-300">{rDeaths}</strong>/
                      <strong className="text-amber-200">{rAssists}</strong>
                    </span>
                    <span className="text-slate-500">·</span>
                    <span>
                      {isEn ? 'CS' : 'Lính'}: <strong className="text-amber-200">{rMinions}</strong>
                    </span>
                    <span className="text-slate-500">·</span>
                    <span>
                      {isEn ? 'Towers' : 'Trụ phá'}:{' '}
                      <strong className="text-orange-300">{rTowers}</strong>
                    </span>
                  </div>
                </div>
              </div>
            );
          })()}
        </>
      )}

      {/* 2V2 TREASURE RUSH 3-CHEST CAPTURE HUD (fallback when Tactical Battlefield is inactive) */}
      {!isMobaRift && !tacticalBattlefield?.active && hud.treasureRushHud && !hud.cinematic?.active && (
        <div className="fixed top-28 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center w-[92vw] max-w-xl pointer-events-none">
          <div className="w-full bg-[#070b15]/94 border border-amber-400/75 rounded-xl px-4 py-2 shadow-xl">
            <div className="flex items-center justify-between text-xs font-bold tabular-nums">
              <span className="text-sky-300">
                {isEn ? 'BLUE TEAM' : 'ĐỘI XANH'}: {Math.round(hud.treasureRushHud.team1Points)}/100
              </span>
              <span className="text-amber-300">
                {isEn ? 'TREASURE RUSH' : 'CƯỚP KHO BÁU'} ·{' '}
                {Math.ceil(hud.treasureRushHud.timeRemainingSec)}s
              </span>
              <span className="text-rose-300">
                {isEn ? 'RED TEAM' : 'ĐỘI ĐỎ'}: {Math.round(hud.treasureRushHud.team2Points)}/100
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 mt-1.5">
              {hud.treasureRushHud.zones.map((z) => (
                <div
                  key={z.zoneId}
                  className="bg-slate-950/90 border border-slate-800 rounded px-2 py-1 text-center text-[11px] tabular-nums"
                >
                  <span className="font-bold text-amber-300">
                    {isEn ? `Chest ${z.zoneId}` : `Rương ${z.zoneId}`}
                  </span>
                  <span className="mx-1 text-slate-500">·</span>
                  <span
                    className={
                      z.ownerTeam === 1
                        ? 'text-sky-300 font-bold'
                        : z.ownerTeam === 2
                          ? 'text-rose-300 font-bold'
                          : 'text-slate-400'
                    }
                  >
                    {z.ownerTeam === 1
                      ? isEn
                        ? 'Blue Held'
                        : 'Xanh giữ'
                      : z.ownerTeam === 2
                        ? isEn
                          ? 'Red Held'
                          : 'Đỏ giữ'
                        : `${Math.round(z.captureProgress * 100)}%`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* LIVE SHAKING COMBO COUNTER + 20-HIT EXECUTION PROMPT */}
      {hud.p1.comboCount >= 2 && (() => {
        const p1ComboRank = getComboRankMeta(hud.p1.comboCount, isEn);
        return (
          <div
            data-testid="p1-combo-counter"
            className={`fixed flex flex-col transition-transform duration-75 ${
              touchCombo ? `${upright ? 'left-[140px] top-[268px]' : 'left-[256px] top-[104px]'} items-start origin-top-left` : 'left-6 top-40 items-start'
            }`}
            style={{ transform: `scale(${comboJoltScale * (touchCombo ? 0.6 : 1)})` }}
          >
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded border font-impact text-[11px] font-bold uppercase tracking-widest manga-stroke-sm mb-1 ${p1ComboRank.badgeClass}`}
            >
              {p1ComboRank.label}
            </span>
            <div className="flex items-baseline gap-1.5 leading-none">
              <span
                key={hud.p1.comboCount}
                className={`inline-block font-impact text-5xl sm:text-6xl font-bold italic leading-none manga-stroke animate-combo-hit-punch ${p1ComboRank.numberClass}`}
              >
                {hud.p1.comboCount}
              </span>
              <span className="font-impact text-2xl font-bold italic text-white manga-stroke">
                HITS!
              </span>
            </div>
            <div className="font-mono-num text-sm font-bold text-orange-300 manga-stroke-sm mt-0.5">
              {hud.p1.comboDamage} DMG · {getLocalizedFightText(hud.p1.lastMoveLabel, lang)}
            </div>
            {hud.p1.comboFinisherReady && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTriggerConditionalP1('F_finisher');
                }}
                className="pointer-events-auto mt-1.5 px-3 py-1 rounded-md bg-gradient-to-r from-[#280b14]/95 via-[#180d1f]/95 to-[#2b1707]/95 hover:brightness-110 text-amber-200 border-2 border-amber-300 font-impact text-xs font-bold uppercase tracking-wider cursor-pointer manga-stroke-sm animate-finisher-shimmer"
              >
                [{k(b.p1_finisher)}] {isEn ? 'COMBO FINISHER!' : 'KẾT LIỄU COMBO!'}
              </button>
            )}
          </div>
        );
      })()}

      {hud.p2.comboCount >= 2 && (() => {
        const p2ComboRank = getComboRankMeta(hud.p2.comboCount, isEn);
        return (
          <div
            data-testid="p2-combo-counter"
            className={`fixed flex flex-col items-end ${
              touchCombo ? `${upright ? 'right-4 top-[268px]' : 'right-[256px] top-[104px]'} origin-top-right scale-[0.6]` : 'right-6 top-40'
            }`}
          >
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded border font-impact text-[11px] font-bold uppercase tracking-widest manga-stroke-sm mb-1 ${p2ComboRank.badgeClass}`}
            >
              {p2ComboRank.label}
            </span>
            <div className="flex items-baseline gap-1.5 leading-none">
              <span
                key={hud.p2.comboCount}
                className="inline-block font-impact text-5xl sm:text-6xl font-bold text-rose-400 italic leading-none manga-stroke animate-combo-hit-punch"
              >
                {hud.p2.comboCount}
              </span>
              <span className="font-impact text-2xl font-bold italic text-white manga-stroke">
                HITS!
              </span>
            </div>
            <div className="font-mono-num text-sm font-bold text-rose-200 manga-stroke-sm mt-0.5">
              {hud.p2.comboDamage} DMG
            </div>
          </div>
        );
      })()}

      {/* FLOATING MANGA COMBAT TEXT */}
      {hud.floatingTexts.map((ft) => (
        <div
          key={ft.id}
          className="fixed animate-float-damage pointer-events-none flex flex-col items-center"
          style={{
            left: `${ft.screenX}%`,
            top: `${ft.screenY}%`,
          }}
        >
          <span
            className="font-impact font-bold italic tracking-wide manga-stroke whitespace-nowrap"
            style={{
              color: ft.color,
              fontSize: `${Math.round(24 * ft.scale)}px`,
            }}
          >
            {ft.text}
          </span>
          {ft.subtext && (
            <span className="font-mono-num text-xs font-bold text-white manga-stroke-sm">
              {ft.subtext}
            </span>
          )}
        </div>
      ))}

      {/* DRAMATIC 2.4S NAVAL CANNON BROADSIDE VIDEO CUT-IN (100% NỘ CHIẾN HẠM) */}
      {navalBanner &&
        !hud.cinematic?.active &&
        dismissedNavalBannerId !== navalBanner.id &&
        (settings.gameplay.sakugaCutscenes ? (
          <NavalBarrageCinema
            key={`naval-cinema-${navalBanner.id}`}
            banner={navalBanner}
            onClose={() => setDismissedNavalBannerId(navalBanner.id)}
          />
        ) : (
          <div
            key={`naval-cutin-${navalBanner.id}`}
            data-testid="naval-barrage-cutin-banner"
            className="fixed inset-x-0 top-[14.5%] z-30 flex flex-col items-center justify-center animate-banner-slam pointer-events-none px-4"
          >
            <div
              className="relative overflow-hidden flex items-center gap-3.5 rounded-2xl border-2 bg-[#060a16]/95 px-4 sm:px-5 py-2.5 shadow-[0_10px_32px_rgba(0,0,0,0.82)] max-w-[92vw]"
              style={{
                borderColor: navalBanner.accentHex,
                boxShadow: `0 0 26px ${navalBanner.accentHex}66, inset 0 1px 0 rgba(255,255,255,0.22)`,
              }}
            >
              <div
                className="relative w-16 h-12 sm:w-20 sm:h-14 rounded-xl border-2 overflow-hidden shrink-0 flex items-center justify-center shadow-lg"
                style={{
                  borderColor: `${navalBanner.accentHex}cc`,
                  backgroundColor: `${navalBanner.accentHex}22`,
                  color: navalBanner.accentHex,
                }}
              >
                <Anchor className="w-6 h-6 opacity-85" />
                <img
                  src={resolveHudShipArtworkPath(navalBanner.shipId)}
                  alt={navalBanner.shipName}
                  decoding="async"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              </div>

              <div className="flex flex-col items-start min-w-0">
                <div
                  className="flex flex-wrap items-center gap-2 text-[10px] font-impact font-bold uppercase tracking-[0.18em]"
                  style={{ color: navalBanner.accentHex }}
                >
                  <span>
                    {navalBanner.side === 'p1'
                      ? isEn
                        ? '⚓ TEAM 1 FLAGSHIP · 100% SHIP RAGE'
                        : '⚓ KỲ HẠM ĐỘI 1 · 100% NỘ PHÁO'
                      : isEn
                        ? '⚓ RIVAL FLAGSHIP · 100% SHIP RAGE'
                        : '⚓ KỲ HẠM ĐỐI PHƯƠNG · 100% NỘ PHÁO'}
                  </span>
                  <span className="px-1.5 py-[1px] rounded border border-white/25 bg-slate-950/90 text-white">
                    {getLocalizedShipRoleBadge(navalBanner.shipId, navalBanner.roleBadgeVi, lang)}
                  </span>
                </div>
                <div
                  className="mt-1 font-display text-base sm:text-xl md:text-2xl font-black uppercase tracking-wide text-left leading-tight manga-stroke"
                  style={{ color: navalBanner.accentHex }}
                >
                  ⚓ {getLocalizedShipName(navalBanner.shipId, navalBanner.shipName, lang).toUpperCase()} · LV.{navalBanner.level}{' '}
                  {isEn ? 'FIRES:' : 'KHAI HỎA:'}{' '}
                  <span className="text-white">
                    {getLocalizedFightText(navalBanner.cannonName, lang).toUpperCase()}!
                  </span>
                </div>
              </div>
            </div>
          </div>
        ))}

      {/* CENTER ANIME SLAM BANNER */}
      {hud.banner && !hud.cinematic?.active && (
        <div
          key={hud.banner.id}
          className="fixed inset-x-0 top-[22%] flex flex-col items-center justify-center animate-banner-slam pointer-events-none px-8"
          style={upright ? UNDER_THE_FIGHTERS : undefined}
        >
          <div
            className="font-display text-3xl md:text-5xl font-black tracking-wide uppercase manga-stroke text-center max-w-[88vw] leading-tight"
            style={{ color: hud.banner.accent, textWrap: 'balance' }}
          >
            {hud.banner.title}
          </div>
          {hud.banner.subtitle && (
            <div className="font-impact text-base md:text-lg tracking-[0.2em] uppercase text-white manga-stroke-sm mt-1 text-center">
              {hud.banner.subtitle}
            </div>
          )}
        </div>
      )}

      {/* HAKI CLASH QTE STRUGGLE OVERLAY */}
      {hud.hakiClash.active && (
        <div
          className="fixed inset-x-0 top-[44%] lp:top-auto lp:bottom-[54px] flex flex-col items-center justify-center px-6"
          style={upright ? UNDER_THE_FIGHTERS : undefined}
        >
          {/* On a phone the panel stays clear of the faces, the item row and the attack buttons. */}
          <div className={`w-full bg-[#070b15]/95 border border-rose-500/80 rounded-xl shadow-2xl ${touchHud ? 'max-w-[272px] lp:max-w-[232px] px-3 py-2' : 'max-w-xl p-4'}`}>
            <div className={`flex items-center justify-between ${touchHud ? 'gap-2 mb-1.5' : 'mb-2'}`}>
              <span className="font-impact text-lg font-bold text-amber-300 uppercase">
                {touchHud
                  ? hud.hakiClash.p1Score
                  : `${fillKeys(isEn ? 'Mash [{light}]' : 'Bấm liên tục [{light}]', isEn)} (${hud.hakiClash.p1Score})`}
              </span>
              <span className={`font-display font-black text-rose-400 tracking-wider ${touchHud ? 'text-base' : 'text-xl'}`}>
                HAKI CLASH · {hud.hakiClash.timeLeft.toFixed(1)}s
              </span>
              <span className="font-impact text-lg font-bold text-sky-300 uppercase">
                {touchHud ? hud.hakiClash.p2Score : `(${hud.hakiClash.p2Score}) ${hud.mode === '2p_local' ? 'P2 [NUM 1]' : 'CPU'}`}
              </span>
            </div>
            <div className={`relative bg-slate-950 border border-slate-800 rounded overflow-hidden ${touchHud ? 'h-3.5' : 'h-5'}`}>
              <div
                className="absolute inset-y-0 left-0 bg-amber-500 transition-all duration-75"
                style={{ width: `${50 + hud.hakiClash.balance * 45}%` }}
              />
              <div
                className="absolute inset-y-0 right-0 bg-sky-500 transition-all duration-75"
                style={{ width: `${50 - hud.hakiClash.balance * 45}%` }}
              />
              <div className="absolute inset-y-0 left-1/2 w-0.5 -ml-[1px] bg-white/80" />
            </div>
            {touchHud && (
              <div className="mt-1.5 text-center text-xs font-black text-amber-200">
                {fillKeys(isEn ? 'Keep tapping [{light}]!' : 'Chạm liên tục [{light}]!', isEn)}
              </div>
            )}
          </div>
        </div>
      )}

      {touchHud && touchControls && renderTouchHud(touchControls)}

      {/* UNIFIED COLLAPSIBLE BOTTOM CONTROL & SKILL DOCK (keyboard and mouse) */}
      {!hud.cinematic?.active && !touchHud && (
        <div
          style={{ transform: `scale(${dockScale})`, transformOrigin: 'bottom center' }}
          className="fixed bottom-2.5 inset-x-0 flex flex-col items-center gap-1.5 px-3"
        >
          {/* Compact 2-Row Training Lab Dock (max-w-[1100px], zero horizontal overflow) */}
          {isTraining && !dockCollapsed && (
            <div className="pointer-events-auto relative flex flex-col items-center max-w-[1100px] w-full">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setLabExpanded((v) => !v);
                }}
                aria-expanded={labExpanded}
                aria-label={
                  labExpanded
                    ? isEn
                      ? 'Hide Training Lab Controls'
                      : 'Thu Gọn Bảng Tập Luyện'
                    : isEn
                      ? 'Show Training Lab Controls'
                      : 'Hiện Bảng Tập Luyện'
                }
                className="flex items-center gap-1.5 px-3 py-0.5 bg-[#070a14]/88 border border-b-0 border-stone-700 rounded-t-lg text-[10px] font-impact uppercase tracking-widest text-amber-300 hover:text-white cursor-pointer"
              >
                {labExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
                <span>
                  {isEn ? 'Training Lab · Last Move:' : 'Training Lab · Chiêu vừa dùng:'}{' '}
                  {getLocalizedFightText(hud.p1.lastMoveLabel, lang)}
                  {hud.freeCamera
                    ? isEn
                      ? ' · FREE CAM (DRAG MOUSE 360°)'
                      : ' · FREE CAM (KÉO CHUỘT XOAY 360°)'
                    : ''}
                </span>
              </button>

              {/* 6-Column Opponent Portrait Popover */}
              {labExpanded && dummyPickerOpen && (
                <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 z-30 w-[92vw] max-w-[660px] rounded-xl border border-cyan-400/50 bg-[#070b15]/96 p-3 shadow-2xl">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-impact text-xs uppercase tracking-wider text-cyan-300">
                      {isEn
                        ? `Select Training Opponent (${allCharacters.length} Fighters)`
                        : `Chọn Đối Thủ Tập Luyện (${allCharacters.length} Nhân Vật)`}
                    </span>
                    <button
                      type="button"
                      tabIndex={-1}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setDummyPickerOpen(false);
                      }}
                      className="px-2 py-0.5 rounded border border-stone-700 bg-[#0d1323] text-[10px] font-impact text-slate-300 hover:text-white cursor-pointer"
                    >
                      {isEn ? 'Close' : 'Đóng'}
                    </button>
                  </div>
                  <div className="grid grid-cols-6 gap-1.5 max-h-[260px] overflow-y-auto pr-1">
                    {allCharacters.map((c) => {
                      const selected = hud.p2.characterId === c.id;
                      const localizedCharName = getLocalizedFighterName(c.id, lang);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          tabIndex={-1}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSetDummyCharacter(c.id);
                            setDummyPickerOpen(false);
                          }}
                          className={`flex flex-col items-center gap-1 p-1.5 rounded-lg border text-center cursor-pointer transition-colors ${
                            selected
                              ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                              : 'border-stone-800 bg-[#0d1323]/85 text-slate-300 hover:border-stone-600'
                          }`}
                        >
                          <CharacterPortrait
                            id={c.id}
                            alt={localizedCharName}
                            className="w-10 h-10 rounded-md"
                            imgClassName="w-full h-full object-cover object-[50%_15%]"
                          />
                          <span className="text-[10px] font-impact uppercase tracking-wide truncate w-full">
                            {localizedCharName}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {labExpanded && (
                <div className="w-full flex flex-col gap-1.5 bg-[#070b15]/94 border border-stone-700 rounded-xl px-3 py-2 shadow-xl">
                  {/* Row 1: Dummy Behavior + Quick-Test Presets */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[10px] font-impact uppercase tracking-wider text-slate-400 mr-0.5">
                        Dummy:
                      </span>
                      {(
                        [
                          { id: 'stand', label: isEn ? 'Stand' : 'Đứng Yên' },
                          { id: 'guard_all', label: isEn ? 'Guard' : 'Đỡ Đòn' },
                          { id: 'auto_parry', label: isEn ? 'Parry' : 'Phản Đòn' },
                          { id: 'jump', label: isEn ? 'Jump' : 'Nhảy' },
                          { id: 'cpu_spar', label: isEn ? 'Spar AI' : 'Đấu AI' },
                        ] as const
                      ).map((dm) => (
                        <button
                          key={dm.id}
                          type="button"
                          tabIndex={-1}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSetTrainingDummyMode(dm.id);
                          }}
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 ${
                            hud.trainingDummyMode === dm.id
                              ? 'bg-[#162038] border-amber-400 text-amber-300 font-bold'
                              : 'bg-[#0d1323]/85 border-stone-700 text-slate-300 hover:text-white'
                          }`}
                        >
                          {dm.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[10px] font-impact uppercase tracking-wider text-slate-400 mr-0.5">
                        {isEn ? 'Quick Test:' : 'Test nhanh:'}
                      </span>
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onApplyTrainingPreset('max_rage');
                        }}
                        className="px-2 py-0.5 rounded-md text-[10px] font-impact uppercase tracking-wider bg-[#0d1323]/85 hover:border-amber-400 border border-stone-700 text-amber-300 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {isEn ? '300 Rage' : 'Nộ 300'}
                      </button>
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onApplyTrainingPreset('awaken_35');
                        }}
                        className="px-2 py-0.5 rounded-md text-[10px] font-impact uppercase tracking-wider bg-[#0d1323]/85 hover:border-orange-400 border border-stone-700 text-orange-300 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {isEn ? 'HP 30% (Awaken)' : 'HP 30% (Thức Tỉnh)'}
                      </button>
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onApplyTrainingPreset('desperation_15');
                        }}
                        className="px-2 py-0.5 rounded-md text-[10px] font-impact uppercase tracking-wider bg-[#0d1323]/85 hover:border-rose-400 border border-stone-700 text-rose-300 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {isEn ? 'HP 12% (Desperation)' : 'HP 12% (Đường Cùng)'}
                      </button>
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onApplyTrainingPreset('combo_20');
                        }}
                        className="px-2 py-0.5 rounded-md text-[10px] font-impact uppercase tracking-wider bg-[#0d1323]/85 hover:border-yellow-400 border border-stone-700 text-yellow-300 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {fillKeys('20 Combo [{finisher}]', isEn)}
                      </button>
                      <button
                        type="button"
                        tabIndex={-1}
                        data-testid="lab-area-change-btn"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onApplyTrainingPreset('area_change');
                        }}
                        className="px-2 py-0.5 rounded-md text-[10px] font-impact uppercase tracking-wider bg-[#0d1323]/85 hover:border-cyan-400 border border-stone-700 text-cyan-300 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Area Change!
                      </button>
                      {onFireFlagshipP1 && (
                        <button
                          type="button"
                          tabIndex={-1}
                          data-testid="lab-fire-flagship-btn"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onFireFlagshipP1();
                          }}
                          className="px-2 py-0.5 rounded-md text-[10px] font-impact uppercase tracking-wider bg-sky-950/80 hover:border-amber-300 border border-sky-400/70 text-amber-200 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {isEn ? '⚓ Flagship [H]' : '⚓ Pháo Hạm [H]'}
                        </button>
                      )}
                      <button
                        type="button"
                        tabIndex={-1}
                        data-testid="lab-observation-test-btn"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onApplyTrainingPreset('observation_test');
                        }}
                        className="px-2 py-0.5 rounded-md text-[10px] font-impact uppercase tracking-wider bg-indigo-950/75 hover:border-cyan-300 border border-cyan-500/65 text-cyan-200 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {isEn ? 'Test Observation Dodge' : 'Thử Né Haki Quan Sát'}
                      </button>
                    </div>
                  </div>

                  {/* Row 2: Opponent Popover + All Dummy Forms + Map + Weather + Utility Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        tabIndex={-1}
                        data-testid="lab-dummy-picker-btn"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          setMapPickerOpen(false);
                          setDummyPickerOpen((v) => !v);
                        }}
                        className="flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-cyan-500/60 bg-[#0d1323]/90 hover:border-cyan-300 text-slate-100 text-[10px] font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <CharacterPortrait
                          id={hud.p2.characterId}
                          alt={getLocalizedFighterName(hud.p2.characterId, lang)}
                          className="w-4 h-4 rounded-sm"
                          imgClassName="w-full h-full object-cover object-[50%_15%]"
                        />
                        <span>
                          {isEn ? 'Opponent:' : 'Đối thủ:'} {getLocalizedFighterName(hud.p2.characterId, lang)} ▾
                        </span>
                      </button>

                      {/* ALL Form Chips F1..Fn for Dummy */}
                      {p2Spec.forms.map((fm) => (
                        <button
                          key={fm.id}
                          type="button"
                          tabIndex={-1}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSetDummyForm(fm.tier);
                          }}
                          aria-label={
                            isEn
                              ? `Set Dummy Form ${getLocalizedFormName(fm.id, fm.name, lang)}`
                              : `Chọn Dạng Đối Thủ ${fm.name}`
                          }
                          className={`px-1.5 py-0.5 rounded-md border text-[10px] font-mono-num font-bold cursor-pointer ${
                            hud.p2.formIndex === fm.tier
                              ? 'bg-[#162038] border-sky-400 text-sky-300'
                              : 'bg-[#0d1323]/85 border-stone-700 text-slate-400 hover:text-white'
                          }`}
                        >
                          F{fm.tier + 1}
                        </button>
                      ))}

                      <span aria-hidden="true" className="text-slate-700 mx-0.5">|</span>

                      <button
                        type="button"
                        tabIndex={-1}
                        data-testid="lab-map-picker-btn"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          setDummyPickerOpen(false);
                          setMapPickerOpen((v) => !v);
                        }}
                        aria-expanded={mapPickerOpen}
                        aria-label={
                          isEn
                            ? `Select arena map: ${stageLabel(hud.stage)}`
                            : `Chọn bản đồ đấu trường: ${stageLabel(hud.stage)}`
                        }
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-amber-400/65 bg-[#0d1323]/95 hover:border-amber-300 hover:bg-[#162038] text-amber-200 text-[10px] font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                      >
                        <span
                          className={`relative w-6 h-3.5 rounded-[3px] overflow-hidden border border-white/20 shrink-0 bg-gradient-to-br ${
                            STAGE_VISUAL_META[hud.stage]?.gradient ?? 'from-slate-800 to-slate-950'
                          }`}
                        >
                          {!failedMapThumbs[hud.stage] && (
                            <img
                              src={STAGE_VISUAL_META[hud.stage]?.artworkPath ?? `/assets/maps/map_${hud.stage}.jpg`}
                              alt={stageLabel(hud.stage)}
                              decoding="async"
                              className="w-full h-full object-cover"
                              onError={() =>
                                setFailedMapThumbs((prev) =>
                                  prev[hud.stage] ? prev : { ...prev, [hud.stage]: true }
                                )
                              }
                            />
                          )}
                        </span>
                        <span>
                          Map: {STAGE_VISUAL_META[hud.stage]?.shortName ?? stageLabel(hud.stage)}
                        </span>
                        <span className="text-amber-300/90 leading-none">▾</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSetInfiniteCooldowns(!hud.trainingInfiniteCooldowns);
                        }}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-impact uppercase tracking-wider border cursor-pointer whitespace-nowrap shrink-0 ${
                          hud.trainingInfiniteCooldowns
                            ? 'bg-emerald-950/80 border-emerald-400/80 text-emerald-300 font-bold'
                            : 'bg-[#0d1323]/85 border-stone-700 text-slate-300'
                        }`}
                      >
                        {hud.trainingInfiniteCooldowns
                          ? isEn
                            ? 'No CD/Rage: ON'
                            : 'No CD/Nộ: ON'
                          : isEn
                            ? 'No CD/Rage: OFF'
                            : 'No CD/Nộ: OFF'}
                      </button>

                      {(
                        [
                          { id: 'sunset', label: 'Sunset' },
                          { id: 'storm', label: 'Storm' },
                          { id: 'moonlight', label: 'Moon' },
                        ] as const
                      ).map((w) => (
                        <button
                          key={w.id}
                          type="button"
                          tabIndex={-1}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSetWeather(w.id);
                          }}
                          className={`px-1.5 py-0.5 rounded-md border text-[10px] font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 ${
                            hud.weather === w.id
                              ? 'bg-[#162038] border-indigo-400 text-indigo-200 font-bold'
                              : 'bg-[#0d1323]/85 border-stone-700 text-slate-400 hover:text-white'
                          }`}
                        >
                          {w.label}
                        </button>
                      ))}

                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onToggleFreeCamera();
                        }}
                        aria-label="Toggle Free Orbit Camera (Key B)"
                        className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-impact uppercase tracking-wider border cursor-pointer whitespace-nowrap shrink-0 ${
                          hud.freeCamera
                            ? 'bg-[#162038] border-amber-400 text-amber-300 font-bold'
                            : 'bg-[#0d1323]/85 border-stone-700 text-slate-200 hover:border-amber-400/70'
                        }`}
                      >
                        <Camera className="w-3 h-3" />
                        <span>Cam [B]</span>
                      </button>

                      <input
                        ref={vrmInputRef}
                        type="file"
                        accept=".vrm"
                        className="hidden"
                        aria-label="Upload VRM in Training"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            onUploadVrm(file);
                            e.currentTarget.value = '';
                          }
                        }}
                      />
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          vrmInputRef.current?.click();
                        }}
                        className="flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-impact uppercase tracking-wider bg-[#0d1323]/85 border border-stone-700 hover:border-sky-400 text-sky-300 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Upload className="w-3 h-3" />
                        <span>.VRM</span>
                      </button>

                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onResetTraining();
                        }}
                        aria-label="Reset Training Positions (Backspace)"
                        className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-impact uppercase tracking-wider bg-[#0d1323]/85 hover:border-slate-400 border border-stone-700 text-white cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Cinema / Zen Collapse Toggle for Bottom Skill Dock */}
          {!isTraining && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setDockCollapsed((v) => !v);
              }}
              aria-label={dockCollapsed ? 'Show Skill Dock' : 'Hide Skill Dock'}
              className="pointer-events-auto flex items-center gap-1 px-2.5 py-0.5 bg-[#070a14]/85 border border-stone-700 rounded-t text-[9px] font-impact uppercase tracking-widest text-slate-300 hover:text-white cursor-pointer"
            >
              {dockCollapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              <span>
                {dockCollapsed
                  ? isEn
                    ? 'Show Skills'
                    : 'Hiện thanh chiêu'
                  : isEn
                    ? 'Hide Skills'
                    : 'Ẩn thanh chiêu'}
              </span>
            </button>
          )}

          {/* 2-Hero Song Tướng / 3-Hero Tam Tướng Combined Squad Ultimate CTA & Charge Pill (Non-MOBA) */}
          {!isMobaRift &&
            showSquadUnionHud &&
            (hud.canTeamUltimate ? (
              <button
                type="button"
                tabIndex={-1}
                data-testid="p1-triple-team-ult-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTriggerTeamUltimateP1?.();
                }}
                className="pointer-events-auto flex items-center gap-2 px-3.5 py-1.5 rounded-full border-2 border-amber-200 bg-gradient-to-r from-rose-700 via-amber-500 to-rose-700 text-white font-impact text-xs font-extrabold uppercase tracking-wider shadow-[0_0_26px_rgba(251,191,36,0.9),0_0_14px_rgba(225,29,72,0.8)] hover:brightness-110 active:scale-95 transition-all cursor-pointer animate-pulse"
              >
                {unionSquadHeroes.length >= 2 && (
                  <span className="flex items-center -space-x-1.5 shrink-0">
                    {unionSquadHeroes.map((hero) => (
                      <span
                        key={hero.key}
                        className="w-6 h-6 rounded-full border-2 border-amber-200 bg-slate-950 overflow-hidden shadow-[0_0_8px_rgba(254,240,138,0.85)]"
                      >
                        <CharacterPortrait
                          id={hero.characterId}
                          formId={hero.formId}
                          isGear5={hero.isGear5}
                          alt={hero.name}
                          className="w-full h-full"
                        />
                      </span>
                    ))}
                  </span>
                )}
                <Zap className="w-3.5 h-3.5 text-yellow-100 shrink-0" />
                <span className="whitespace-nowrap">
                  {isDuoUnionSquad
                    ? isEn
                      ? fillKeys('⚡ DUO UNION ULT [{skill1}+{skill2}+{ult} / {transform_next}]', true)
                      : fillKeys('⚡ HỢP KÍCH SONG TƯỚNG [{skill1}+{skill2}+{ult} / {transform_next}]', false)
                    : isEn
                      ? fillKeys('⚡ TRIPLE UNION ULT [{skill1}+{skill2}+{ult} / {transform_next}]', true)
                      : fillKeys('⚡ HỢP KÍCH TAM TƯỚNG [{skill1}+{skill2}+{ult} / {transform_next}]', false)}
                </span>
              </button>
            ) : (
              <div
                data-testid="p1-triple-team-ult-charge"
                className="pointer-events-none flex items-center gap-2 px-3 py-1 rounded-full border border-amber-400/50 bg-[#070a14]/92 text-[10px] font-mono-num font-bold text-amber-100 uppercase tracking-wider shadow-lg"
              >
                {unionSquadHeroes.length >= 2 && (
                  <span className="flex items-center -space-x-1 shrink-0">
                    {unionSquadHeroes.map((hero, idx) => {
                      const segCount = isDuoUnionSquad ? 2 : 3;
                      const segThreshold = ((idx + 1) / segCount) * 100;
                      const lit = hud.teamUltChargePct >= segThreshold;
                      return (
                        <span
                          key={hero.key}
                          className={`w-4 h-4 rounded-full border overflow-hidden bg-slate-950 ${
                            lit
                              ? 'border-amber-300 shadow-[0_0_6px_rgba(251,191,36,0.75)]'
                              : 'border-slate-600 opacity-75'
                          }`}
                        >
                          <CharacterPortrait
                            id={hero.characterId}
                            formId={hero.formId}
                            isGear5={hero.isGear5}
                            alt={hero.name}
                            className="w-full h-full"
                          />
                        </span>
                      );
                    })}
                  </span>
                )}
                <Zap className="w-3 h-3 text-amber-400 shrink-0" />
                <span className="whitespace-nowrap">
                  {isDuoUnionSquad
                    ? isEn
                      ? `Duo Union: ${hud.teamUltChargePct}%`
                      : `Hợp Kích Song Tướng: ${hud.teamUltChargePct}%`
                    : isEn
                      ? `Triple Union: ${hud.teamUltChargePct}%`
                      : `Hợp Kích Tam Tướng: ${hud.teamUltChargePct}%`}
                </span>
                <span className="flex items-center gap-1 shrink-0">
                  {Array.from({ length: isDuoUnionSquad ? 2 : 3 }).map((_, segIdx) => {
                    const segCount = isDuoUnionSquad ? 2 : 3;
                    const segStart = (segIdx / segCount) * 100;
                    const segSize = 100 / segCount;
                    const segFill = Math.max(
                      0,
                      Math.min(100, ((hud.teamUltChargePct - segStart) / segSize) * 100)
                    );
                    return (
                      <span
                        key={segIdx}
                        className="w-7 h-2 rounded-full bg-slate-950 overflow-hidden border border-amber-500/45"
                      >
                        <span
                          className={`block h-full transition-all duration-150 ${
                            segFill >= 100
                              ? 'bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 shadow-[0_0_8px_rgba(254,240,138,0.9)]'
                              : 'bg-gradient-to-r from-rose-500 via-amber-400 to-yellow-200'
                          }`}
                          style={{ width: `${segFill}%` }}
                        />
                      </span>
                    );
                  })}
                </span>
              </div>
            ))}

          {/* Dynamic Haki Guard-Break Charge Meter (Hold Left-Click / Light Attack) */}
          {!dockCollapsed && hud.p1GuardBreakCharge?.active && (() => {
            const cg = hud.p1GuardBreakCharge;
            const pct = Math.max(0, Math.min(100, Math.round(cg.progress * 100)));
            return (
              <div
                data-testid="p1-guard-break-charge-bar"
                className={`pointer-events-none flex flex-col gap-1 w-[310px] max-w-[92vw] rounded-xl border-2 px-3 py-1.5 backdrop-blur-md shadow-2xl ${
                  cg.ready
                    ? 'border-amber-300 bg-gradient-to-r from-amber-950/95 via-rose-950/95 to-amber-950/95 shadow-[0_0_24px_rgba(251,191,36,0.7)] animate-pulse'
                    : 'border-rose-400/75 bg-[#070b15]/92 shadow-[0_0_16px_rgba(244,63,94,0.35)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10.5px] font-black uppercase tracking-wide">
                  <span className={cg.ready ? 'text-amber-200' : 'text-rose-200'}>
                    {cg.ready
                      ? isEn
                        ? '💥 MAX GUARD BREAK — RELEASE!'
                        : '💥 ĐỦ LỰC PHÁ GIÁP — THẢ CHUỘT!'
                      : isEn
                        ? `⚡ CHARGING GUARD BREAK (${pct}%)`
                        : `⚡ GỒNG PHÁ GIÁP (${pct}%)`}
                  </span>
                  <span className="font-mono-num text-[9.5px] text-slate-200">
                    {isEn ? 'Armor' : 'Giáp'}: {cg.targetArmor} · {isEn ? 'Pen' : 'Xuyên'}: {cg.attackerArmorPenPct}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-950 border border-white/15 overflow-hidden">
                  <div
                    className={`h-full transition-[width] duration-75 ${
                      cg.ready
                        ? 'bg-gradient-to-r from-amber-300 via-yellow-200 to-rose-400'
                        : 'bg-gradient-to-r from-rose-500 via-orange-400 to-amber-300'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })()}

          {/* MOBA PC BOTTOM DOCK AUGMENTS: Ally Union Action Bar + Loadout/Buffs Strip + P1 Awaken/Forms/Rage/Energy/Stamina */}
          {!dockCollapsed && isMobaRift && mobaRift && (() => {
            const mobaExt = mobaRift;
            const localHero = mobaLocalHero;

            const xpPct = localHero
              ? Math.max(0, Math.min(100, (localHero.xp / Math.max(1, localHero.xpToNext)) * 100))
              : 0;
            const p1HpBarPct = Math.max(0, Math.min(100, (hud.p1.hp / Math.max(1, hud.p1.maxHp)) * 100));
            const p1StamPct = Math.max(0, Math.min(100, (hud.p1.stamina / Math.max(1, hud.p1.maxStamina)) * 100));
            const p1EnPct = Math.max(
              0,
              Math.min(100, ((hud.p1.skillEnergy ?? 100) / Math.max(1, hud.p1.maxSkillEnergy ?? 100)) * 100)
            );
            const activeMapTheme =
              MOBA_MAP_THEMES.find((t) => t.id === mobaExt.mapTheme) ?? MOBA_MAP_THEMES[0];
            const dockThemeFx =
              MOBA_HUD_THEME_VISUALS[activeMapTheme.id] ?? MOBA_HUD_THEME_VISUALS.grandline_classic;
            const atApexForm = hud.p1.formIndex >= p1Spec.forms.length - 1;
            const effectiveAwakenReady = freeMeter && !atApexForm ? 'max' : hud.p1.awakenReady ?? 'none';

            return (
              <div className="pointer-events-auto flex flex-col items-center gap-1.5 max-w-[98vw]">
                {unionShown(mobaExt.allyUnion) && (
                  <UnionBar union={mobaExt.allyUnion} me={hud.p1.characterId} en={isEn} keyLabel={k(b.p1_transform_next)} onPress={onMobaAllyUnion} />
                )}

                {/* Compact MOBA Loadout & Buffs Strip (Lv + XP + 6 Item Artworks + Shop [P] + Buff Pills) */}
                {localHero && (
                  <div
                    data-testid="moba-bottom-loadout-strip"
                    style={{
                      borderColor: dockThemeFx.borderTint,
                      boxShadow: `0 10px 26px rgba(0,0,0,0.88), ${dockThemeFx.glowShadow}`,
                    }}
                    className="relative overflow-hidden flex flex-wrap items-center justify-center gap-2 rounded-xl border bg-[#070b17]/95 px-2.5 py-1.5"
                  >
                    <div
                      aria-hidden="true"
                      className={`absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r ${dockThemeFx.hairline}`}
                    />
                    {/* Level + XP Bar */}
                    <div className="flex items-center gap-1.5 pr-1 border-r border-white/10">
                      <span className="rounded border border-amber-300/75 bg-amber-500/20 px-1.5 py-0.5 font-mono-num text-[10.5px] font-black text-amber-200">
                        Lv.{localHero.level}
                      </span>
                      <div className="flex flex-col gap-0.5 w-16">
                        <div className="h-1.5 w-full rounded-full bg-slate-950 border border-slate-700 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-violet-400 to-fuchsia-300 transition-[width] duration-150"
                            style={{ width: `${xpPct}%` }}
                          />
                        </div>
                        <span className="font-mono-num text-[8px] font-bold text-slate-300 leading-none">
                          XP {Math.floor(localHero.xp)}/{Math.max(1, localHero.xpToNext)}
                        </span>
                      </div>
                    </div>

                    {/* 6 Equipped Item Artwork Slots */}
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 6 }, (_, idx) => {
                        const itemId = localHero.items[idx];
                        const item = itemId ? MOBA_ITEM_MAP[itemId] : undefined;
                        return (
                          <span
                            key={idx}
                            data-testid={`moba-dock-item-slot-${idx}`}
                            title={item ? (isEn ? item.nameEn : item.nameVi) : isEn ? 'Empty Item Slot' : 'Ô Trang Bị Trống'}
                            className={`inline-flex w-8 h-8 items-center justify-center rounded-lg border ${
                              item
                                ? 'bg-[#0b1328] shadow-sm'
                                : 'border-slate-800 bg-slate-950/80 text-slate-700'
                            }`}
                            style={item ? { borderColor: `${item.accentHex}cc` } : undefined}
                          >
                            {itemId ? (
                              <MobaItemArtSvg itemId={itemId} className="w-7 h-7" />
                            ) : (
                              <span className="text-[9px] font-mono-num font-bold text-slate-600">{idx + 1}</span>
                            )}
                          </span>
                        );
                      })}
                    </div>

                    {/* Shop [P] Quick Button */}
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="moba-dock-shop-btn"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        handleOpenMobaShopResolved();
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[10.5px] font-black cursor-pointer whitespace-nowrap transition-colors ${
                        mobaRift.inBase || mobaExt.allowRemoteShop
                          ? 'border-amber-300 bg-amber-400/20 text-amber-200 hover:bg-amber-400 hover:text-stone-950'
                          : 'border-slate-600 bg-slate-900/90 text-slate-200 hover:border-amber-300'
                      }`}
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>{isEn ? '🛒 Shop [P]' : 'Shop [P]'}</span>
                    </button>

                    {/* Active Jungle / Kraken Buff Pills */}
                    {localHero.buffs.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1 pl-1 border-l border-white/10">
                        {localHero.buffs.map((bf) => {
                          const sec = Math.max(1, Math.ceil(bf.remainingSec));
                          const label =
                            bf.id === 'blue_buff'
                              ? isEn
                                ? `❄️ Blue +26R/s · ${sec}s`
                                : `❄️ Bùa Xanh +26N/s · ${sec}s`
                              : bf.id === 'red_buff'
                                ? isEn
                                  ? `🔥 Red +ATK & Burn · ${sec}s`
                                  : `🔥 Bùa Đỏ +Công/Đốt · ${sec}s`
                                : bf.id === 'kraken_emperor'
                                  ? isEn
                                    ? `👑 Emperor +42% ATK · +12% speed · ${sec}s`
                                    : `👑 Hải Hoàng +42% Công · +12% Tốc · ${sec}s`
                                  : isEn
                                    ? `🐙 Kraken +25% ATK · ${sec}s`
                                    : `🐙 Kraken +25% Công · ${sec}s`;
                          return (
                            <span
                              key={bf.id}
                              className={`rounded-md border px-1.5 py-0.5 font-mono-num text-[9.5px] font-black whitespace-nowrap ${
                                bf.id === 'blue_buff'
                                  ? 'border-sky-400/75 bg-sky-950/85 text-sky-200'
                                  : bf.id === 'red_buff'
                                    ? 'border-orange-400/75 bg-orange-950/85 text-orange-200'
                                    : bf.id === 'kraken_emperor'
                                      ? 'border-amber-300 bg-red-950/90 text-amber-200'
                                      : 'border-fuchsia-400/75 bg-fuchsia-950/85 text-fuchsia-200'
                              }`}
                            >
                              {label}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Sleek 52px Square Skill Icons Dock + P1 [SPACE] Jump Controls + Separate Compact [Y] [P] [F] Mastery Cluster */}
          {!dockCollapsed && (
            <div className="pointer-events-auto flex flex-wrap items-end justify-center gap-2 max-w-[98vw]">
              {/* Left Tactical Core Combat Cluster featuring Prominent Clickable & Touch-Friendly [SPACE] NHẢY Pill */}
              {!isMobaRift && <div
                data-testid="p1-core-combat-controls"
                className="flex flex-col gap-1 bg-[#070b15]/94 border border-stone-700/80 p-1.5 rounded-xl shadow-2xl shrink-0"
              >
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="p1-jump-button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    window.dispatchEvent(new CustomEvent('gld3d:player-jump'));
                  }}
                  title={
                    isEn
                      ? `Jump / Aerial Dodge [${k(b.p1_jump)}] — Click, tap, or press [${k(b.p1_jump)}]`
                      : `Nhảy / Bật Không Trung [${k(b.p1_jump)}] — Bấm chuột, chạm màn hình hoặc nhấn phím [${k(b.p1_jump)}]`
                  }
                  aria-label={
                    isEn
                      ? `Jump (${k(b.p1_jump)})`
                      : `Nhảy (${k(b.p1_jump)})`
                  }
                  className="group touch-manipulation flex items-center justify-between gap-2 px-2.5 py-1.5 min-h-[34px] rounded-lg border-2 border-cyan-400/85 hover:border-amber-300 bg-gradient-to-r from-cyan-950/95 via-[#0e1e38] to-sky-950/95 hover:from-cyan-900/95 hover:to-sky-900/95 active:scale-95 text-white shadow-[0_0_14px_rgba(34,211,238,0.28)] transition-all cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-cyan-300 group-hover:bg-amber-300 text-stone-950 font-mono-num text-[10px] font-black leading-none tracking-tight shadow-sm transition-colors">
                      [{k(b.p1_jump)}]
                    </span>
                    <span className="font-impact text-xs font-extrabold uppercase tracking-wider text-cyan-100 group-hover:text-amber-200">
                      {isEn ? 'JUMP' : 'NHẢY'}
                    </span>
                  </span>
                  <ArrowUp className="w-3.5 h-3.5 text-cyan-300 group-hover:text-amber-300 transition-transform group-hover:-translate-y-0.5 shrink-0" />
                </button>

                {/* Core Combat Keybinding Hints: Dash / Guard / Attack / Skills */}
                <div className="grid grid-cols-2 gap-1 text-[9px] font-mono-num leading-none">
                  {/* The dash does nothing in the 5v5. */}
                  {!isMobaRift && <span
                    title={isEn ? `Dash / Quick Dodge [${k(b.p1_dash)}]` : `Lướt / Né nhanh [${k(b.p1_dash)}]`}
                    className="inline-flex items-center justify-between gap-1 px-1.5 py-1 rounded bg-[#0d1323]/90 border border-stone-800 text-slate-200 whitespace-nowrap"
                  >
                    <strong className="text-sky-300">[{k(b.p1_dash)}]</strong>
                    <span className="font-sans font-bold text-slate-300">
                      {isEn ? 'Dash' : 'Lướt'}
                    </span>
                  </span>}
                  <span
                    title={isEn ? `Guard / Block [${k(b.p1_guard)}]` : `Phòng thủ / Đỡ đòn [${k(b.p1_guard)}]`}
                    className="inline-flex items-center justify-between gap-1 px-1.5 py-1 rounded bg-[#0d1323]/90 border border-stone-800 text-slate-200 whitespace-nowrap"
                  >
                    <strong className="text-amber-300">[{k(b.p1_guard)}]</strong>
                    <span className="font-sans font-bold text-slate-300">
                      {isEn ? 'Guard' : 'Đỡ'}
                    </span>
                  </span>
                  <span
                    title={
                      isEn
                        ? `Light / Charged Guard Break [Hold ${k(b.p1_light)}] · Heavy [${k(b.p1_heavy)}]`
                        : `Đánh thường / Giữ ${k(b.p1_light)} Tích Lực Phá Giáp · Phá Giáp [${k(b.p1_heavy)}]`
                    }
                    className="inline-flex items-center justify-between gap-1 px-1.5 py-1 rounded bg-[#0d1323]/90 border border-stone-800 text-slate-200 whitespace-nowrap"
                  >
                    <strong className="text-rose-300">
                      [{k(b.p1_light)}/{k(b.p1_heavy)}]
                    </strong>
                    <span className="font-sans font-bold text-slate-300">
                      {isEn ? 'Atk' : 'Đánh'}
                    </span>
                  </span>
                  <span
                    title={
                      isEn
                        ? `Specials & Ultimate [${k(b.p1_skill1)} / ${k(b.p1_skill2)} / ${k(b.p1_ult)}]`
                        : `Tuyệt kỹ & Chiêu cuối [${k(b.p1_skill1)} / ${k(b.p1_skill2)} / ${k(b.p1_ult)}]`
                    }
                    className="inline-flex items-center justify-between gap-1 px-1.5 py-1 rounded bg-[#0d1323]/90 border border-stone-800 text-slate-200 whitespace-nowrap"
                  >
                    <strong className="text-violet-300">
                      [{k(b.p1_skill1)}/{k(b.p1_skill2)}/{k(b.p1_ult)}]
                    </strong>
                    <span className="font-sans font-bold text-slate-300">
                      {isEn ? 'Skill' : 'Chiêu'}
                    </span>
                  </span>
                </div>
              </div>}

              {hud.p1.skillChain && (
                <div role="status" className="inline-flex self-center items-center gap-2 rounded-full border border-cyan-300/40 bg-[#071321]/95 px-3 py-1 font-mono-num text-[11px] font-bold text-cyan-200">
                  <span>{hud.p1.skillChain.label}</span>
                  {hud.p1.skillChain.queued && <span className="text-amber-200">→ {hud.p1.skillChain.queued}</span>}
                </div>
              )}
              {/* Primary 7-Skill Dock + Clickable Heavy Attack */}
              <div
                data-testid="skill-dock"
                className="flex items-start gap-2 bg-[#070b15]/94 border border-stone-700/80 px-2.5 py-2 rounded-2xl shadow-2xl overflow-x-auto"
              >
                {SKILL_SLOTS.map((slot, slotIndex) => {
                  const keyLabel =
                    slot === 'W_U'
                      ? `${k(b.p1_up)}+${k(b.p1_skill1)}`
                      : slot === 'S_U'
                        ? `${k(b.p1_down)}+${k(b.p1_skill1)}`
                        : slot === 'S_I'
                          ? `${k(b.p1_down)}+${k(b.p1_skill2)}`
                          : slot === 'U_neutral'
                            ? k(b.p1_skill1)
                            : slot === 'I_neutral'
                              ? k(b.p1_skill2)
                              : slot === 'W_I'
                                ? `${k(b.p1_up)}+${k(b.p1_skill2)}`
                                : k(b.p1_ult);
                  const dirComboHighlight =
                    (heldMoveDir === 'W' && (slot === 'W_U' || slot === 'W_I' || slot === 'U_neutral' || slot === 'I_neutral')) ||
                    (heldMoveDir === 'S' && (slot === 'S_U' || slot === 'S_I' || slot === 'U_neutral' || slot === 'I_neutral'));
                  const skill = activeSkills[slot];
                  const st = skillStates[slot];
                  const { again, cd, maxCd, rageCost, onCooldown, link, stacksNeeded, canPay, ready, isUlt, isSuper, isEx } = st;
                  const ultimateLevelLocked = st.levelLocked;
                  const passive = hud.p1.passive;
                  const next = st.next === 'Q' ? k(b.p1_skill1) : st.next === 'E' ? k(b.p1_skill2) : undefined;

                  const localizedSkillName = again ? stepName(again.plan, isEn) : moveNames[slotIndex];
                  const costLabel = link ? (isEn ? 'Quick · 14 energy' : 'Đánh nhanh · 14 NL') :
                    slot==='O_ult'
                      ? [`${rageCost} ${isEn?'rage':'nộ'}`,
                          stacksNeeded ? `${passive?.stacks ?? 0}/${stacksNeeded} ${isEn?'stacks':'tầng'}` : '',
                          `CD ${maxCd}s`,
                          ultimateLevelLocked ? (isEn ? `Unlock at Lv. 4 · Lv. ${mobaLocalHero?.level ?? 1}` : `Mở cấp 4 · Cấp ${mobaLocalHero?.level ?? 1}`) : ''].filter(Boolean).join(' · ')
                      : rageCost === 0
                        ? `${!usesRage ? (isEn ? "22 energy · " : "22 năng lượng · ") : ""}CD ${skill?.cd ?? 4}s`
                        : `${rageCost} ${isEn?'RAGE':'NỘ'}`;

                  const cdDeg = onCooldown
                    ? Math.min(360, (cd / Math.max(0.5, maxCd)) * 360)
                    : 0;

                  const ringStyle = isUlt
                    ? ready
                      ? 'border-amber-300 shadow-[0_0_16px_rgba(168,85,247,0.55)] bg-gradient-to-br from-purple-950/90 to-amber-950/60'
                      : 'border-stone-800 bg-[#0b101d] opacity-60'
                    : isSuper
                      ? ready
                        ? 'border-orange-400 shadow-[0_0_10px_rgba(251,146,60,0.35)] bg-[#140e12]'
                        : 'border-stone-800 bg-[#0b101d] opacity-60'
                      : isEx
                        ? ready
                          ? 'border-amber-400/90 shadow-[0_0_10px_rgba(251,191,36,0.3)] bg-[#14120c]'
                          : 'border-stone-800 bg-[#0b101d] opacity-60'
                        : ready
                          ? 'border-slate-600 hover:border-cyan-400 bg-[#0d1424]'
                          : 'border-stone-800 bg-[#0b101d] opacity-65';

                  const badgeColor = isUlt
                    ? 'text-amber-300 border-amber-400/60'
                    : isSuper
                      ? 'text-orange-300 border-orange-400/60'
                      : isEx
                        ? 'text-yellow-300 border-yellow-400/60'
                        : 'text-cyan-300 border-slate-700';

                  let tip=null;
                  if(hoverSkill?.slot===slot && skill){
                    const id=hud.p1.characterId;
                    const spec=ultimateSpec(id,hud.p1.formIndex,hud.p1.subMode==='snakeman');
                    const guide=ultimateGuide(spec,isEn);
                    const next2=stepGuide(id,hud.p1.formIndex,isEn,hud.p1.subMode==='snakeman');
                    const details=again?[next2]:slot==='O_ult'?
                      [ultimateLevelLocked ? (isEn?'Unlocks at level 4':'Mở ở cấp 4') : '',
                        guide.geometry,guide.target,guide.timing,guide.effect,next2,
                        (()=>{const sp=isMobaRift?supportPulse(id,'R'):undefined;return sp?'🛡️ '+supportPulseGuide(sp,isEn):'';})(),
                        signatureGuide(id,isEn),
                        ...(isMobaRift?momentGuide(id,spec,isEn):[]),
                        spec.requiredPassiveStacks?passiveGuide(id,isEn,true):'',
                        (()=>{const st=isMobaRift?followUpFor(id,'R'):undefined;return st?'⚔️ '+followGuide(st,isEn,'R'):'';})(),
                        isMobaRift && mobaLocalHero?.summonerSpellId==='flash'?(isEn?'Flash before impact to reposition.':'Giữ hướng và nhấn F trước đòn đầu để Tốc Biến.'):'',
                        spec.self?(isEn?'Press R: casts at once, no aim':'Bấm R là tung ngay, không cần nhắm'):
                        isEn?'Left click to cast · Right click / Esc to cancel':'Chuột trái tung chiêu · Chuột phải / Esc để hủy']:
                      [costLabel,skillGuide(id,slot,skill,isEn),
                        (()=>{const b=isMobaRift?skillBand(slot):null;const sp=b?supportPulse(id,b):undefined;return sp?'🛡️ '+supportPulseGuide(sp,isEn)+(sp.cd?' · CD '+sp.cd+'s':''):'';})(),
                        (()=>{const fu=isMobaRift?followUpForSlot(id,slot):undefined;return fu?(fu.recast?'🔁 ':'⚔️ ')+followGuide(fu,isEn,skillBand(slot)??undefined):'';})(),
                        (()=>{const m=isMobaRift?kitMoveFor(id,slot):undefined;return m?kitMoveIcon[m.kind]+' '+kitMoveLabel(m,isEn)+(m.kind==='vault'||m.kind==='blink'?(isEn?' · clears walls':' · vượt địa hình'):m.kind==='phase'?(isEn?' · immune 0.5s':' · miễn sát thương 0,5s'):''):'';})()];
                    tip=createPortal(<div role="tooltip" id="battle-skill-tip"
                      className="fixed pointer-events-none z-[220] rounded-xl border border-cyan-300/50 bg-slate-950/95 px-4 py-3 text-left text-xs leading-relaxed text-slate-100 shadow-2xl"
                      style={{width:'min(390px, 94vw)',left:hoverSkill.x,bottom:hoverSkill.bottom,maxHeight:'70vh',overflow:'hidden',fontSize:'clamp(10px,1.75vh,12px)',lineHeight:1.35}}>
                      <div className="font-black text-amber-200">{keyLabel} · {localizedSkillName}</div>
                      {!again && <div className="text-cyan-200 font-bold">{isEn?'Base damage':'Sát thương cơ bản'} · {link?.damage??skill.damage}</div>}
                      {details.filter(Boolean).map((line,i)=><div key={i} className="mt-1 whitespace-pre-line">{line}</div>)}
                    </div>,document.body);
                  }
                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={ultimateLevelLocked}
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onTriggerSkillP1(slot);
                      }}
                      onPointerEnter={event=>{
                        if(event.pointerType==='touch')return;
                        const rect=event.currentTarget.getBoundingClientRect();
                        const width=Math.min(390,window.innerWidth*.94);
                        setHoverSkill({slot,x:Math.max(6,Math.min(window.innerWidth-width-6,rect.left+(rect.width-width)/2)),
                          bottom:Math.min(window.innerHeight*.28,window.innerHeight-rect.top+10)});
                      }}
                      onPointerLeave={()=>setHoverSkill(null)}
                      aria-describedby={tip?'battle-skill-tip':undefined}
                      aria-label={`${localizedSkillName} (${keyLabel}, ${costLabel})`}
                      className={`group relative flex flex-col items-center gap-1 w-[58px] shrink-0 ${ultimateLevelLocked ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                    >
                      {tip}
                      <div
                        className={`relative w-[52px] h-[52px] rounded-xl border-2 overflow-hidden transition-transform group-hover:scale-[1.04] ${ringStyle} ${
                          next ? 'ring-2 ring-amber-300 scale-[1.04]' : dirComboHighlight ? 'ring-2 ring-cyan-300/90 scale-[1.04]' : ''
                        }`}
                      >
                        {heldMoveDir && (slot === 'U_neutral' || slot === 'I_neutral') && (
                          <span className="absolute top-0.5 left-0.5 z-10 px-1 rounded bg-cyan-500/95 text-[8px] font-mono-num font-black text-stone-950 leading-tight shadow">
                            {heldMoveDir}+
                          </span>
                        )}
                        <span className={`absolute inset-0 ${!canPay || onCooldown ? 'opacity-45 grayscale-[45%]' : ''}`}>
                          {slot === 'O_ult' ? (
                            <SkillPicture art={skillArts.O_ult}>
                              <CharacterPortrait
                                id={hud.p1.characterId}
                                formId={hud.p1.formId}
                                isGear5={p1Gear5}
                                alt=""
                                className="w-full h-full"
                                imgClassName="w-full h-full object-cover object-[50%_15%]"
                              />
                            </SkillPicture>
                          ) : (
                            <SkillIcon kind={skillGlyphs[slot]} tint={skillTint} art={skillArts[slot]} />
                          )}
                        </span>

                        {ultimateLevelLocked && (
                          <span className="absolute inset-0 z-20 flex items-center justify-center bg-[#050914]/80 text-[10px] font-black tracking-wide text-amber-200">
                            {isEn ? 'LV 4' : 'CẤP 4'}
                          </span>
                        )}

                        {again && <StepCover press={again} />}
                        {st.chain && <ChainCover press={st.chain} />}
                        {/* Conic-gradient Cooldown Sweep Overlay */}
                        {onCooldown && (
                          <div
                            className="absolute inset-0 pointer-events-none"
                            style={{
                              background: `conic-gradient(rgba(7, 10, 20, 0.84) ${cdDeg}deg, transparent ${cdDeg}deg)`,
                            }}
                          />
                        )}

                        {onCooldown && (
                          <span className="absolute inset-0 flex items-center justify-center font-mono-num text-xs font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                            {cd.toFixed(1)}
                          </span>
                        )}

                        {rageCost > 0 && !onCooldown && !again && !st.chain && (
                          <span className="absolute top-0.5 right-0.5 px-1 rounded bg-[#070a14]/85 text-[8px] font-mono-num font-bold text-amber-300">
                            {link ? (isEn ? '14 EN' : '14 NL') : rageCost >= 100 ? `${Math.round(rageCost / 100)}N` : `${rageCost}n`}
                          </span>
                        )}
                      </div>

                      {/* Key Badge Pill below icon */}
                      <span
                        className={`px-1.5 py-[1px] rounded-full border bg-[#0d1323]/95 text-[9px] font-mono-num font-bold leading-none ${badgeColor}`}
                      >
                        {next ? `→ [${next}]` : `[${keyLabel}]`}
                      </span>

                      {/* Short caption */}
                      {settings.gameplay.skillDockCaptions && (
                        <span className="w-full line-clamp-2 [overflow-wrap:anywhere] text-center text-[9px] font-medium text-slate-300 leading-[1.15]">
                          {again ? localizedSkillName : moveCaptions[slotIndex]}
                        </span>
                      )}
                    </button>
                  );
                })}

                {/* Clickable [L] Heavy Attack / Guard Break Button inside Skill Dock */}
                <button
                  key="p1-heavy-attack"
                  type="button"
                  tabIndex={-1}
                  data-testid="p1-heavy-attack-button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTriggerHeavyP1?.();
                  }}
                  title={
                    isEn
                      ? `Heavy Break [${k(b.p1_heavy)}] — Click or press [${k(b.p1_heavy)}] (or hold ${k(b.p1_light)} to charge Guard Break vs enemy Armor)`
                      : `Đòn Nặng / Phá Giáp [${k(b.p1_heavy)}] — Bấm chuột hoặc [${k(b.p1_heavy)}] (hoặc giữ ${k(b.p1_light)} tích lực phá giáp theo đồ địch & xuyên giáp)`
                  }
                  aria-label={
                    isEn
                      ? `Heavy Attack (${k(b.p1_heavy)})`
                      : `Đòn Nặng Phá Giáp (${k(b.p1_heavy)})`
                  }
                  className="group flex flex-col items-center gap-1 w-[58px] shrink-0 cursor-pointer"
                >
                  <div className="relative w-[52px] h-[52px] rounded-xl border-2 border-rose-400/90 hover:border-amber-300 bg-gradient-to-br from-rose-950/90 via-[#1b0b16] to-amber-950/75 shadow-[0_0_12px_rgba(244,63,94,0.4)] flex items-center justify-center overflow-hidden transition-transform group-hover:scale-[1.04] group-active:scale-95">
                    <Swords className="w-6 h-6 text-rose-200 group-hover:text-amber-200 transition-colors" />
                    <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-[#070a14]/85 text-[7.5px] font-mono-num font-black text-rose-300">
                      BRK
                    </span>
                  </div>
                  <span className="px-1 py-[1px] rounded-full border border-rose-400/70 bg-[#0d1323]/95 text-[8px] font-mono-num font-bold leading-none tracking-tight whitespace-nowrap text-rose-300">
                    [{k(b.p1_heavy)}]
                  </span>
                  {settings.gameplay.skillDockCaptions && (
                    <span className="w-full line-clamp-2 text-center text-[9px] font-medium text-slate-300 leading-[1.15]">
                      {isEn ? 'Heavy Break' : 'Phá Giáp'}
                    </span>
                  )}
                </button>
              </div>

              {/* MOBA [F] Summoner Spell 56x56 Tile + 6-Spell Quick-Swap Popover */}
              {isMobaRift && mobaRift && (() => {
                const equippedId: MobaSummonerSpellId = mobaLocalHero?.summonerSpellId ?? 'flash';
                const spellSpec = summonerLook(equippedId, mobaLocalHero?.level ?? 1);
                const summCd = Math.max(0, mobaLocalHero?.summonerCooldownSec ?? 0);
                const summMaxCd = Math.max(1, mobaLocalHero?.summonerMaxCooldownSec ?? spellSpec.cooldownSec);
                const summOnCd = summCd > 0.05;
                const summCdDeg = summOnCd ? Math.min(360, (summCd / summMaxCd) * 360) : 0;

                return (
                  <div className="relative flex flex-col items-center bg-[#070b15]/94 border border-stone-700/80 px-2 py-2 rounded-2xl shadow-2xl shrink-0">
                    {/* Upward 6-Spell Quick-Swap Selector Popover */}
                    {summonerPickerOpen && (
                      <SummonerPicker
                        equipped={equippedId}
                        isEn={isEn}
                        onPick={onMobaSelectSummoner}
                        onClose={() => setSummonerPickerOpen(false)}
                        className="absolute bottom-full mb-2.5 right-0 sm:left-1/2 sm:-translate-x-1/2"
                      />
                    )}

                    {/* Main 56x56 Summoner Spell Cast Button + Corner Swap Trigger */}
                    <div className="relative">
                      <button
                        type="button"
                        tabIndex={-1}
                        data-testid="moba-summoner-spell-btn"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onMobaCastSummoner?.();
                        }}
                        title={`${isEn ? spellSpec.nameEn : spellSpec.nameVi} [F] — ${isEn ? spellSpec.descEn : spellSpec.descVi}`}
                        aria-label={`${isEn ? spellSpec.nameEn : spellSpec.nameVi} (F)`}
                        className={`relative w-[56px] h-[56px] rounded-xl border-2 flex items-center justify-center overflow-hidden transition-transform hover:scale-[1.04] active:scale-95 cursor-pointer ${
                          summOnCd ? 'opacity-70 grayscale-[35%]' : ''
                        }`}
                        style={{
                          borderColor: summOnCd ? '#475569' : spellSpec.accentHex,
                          backgroundColor: '#0b1326',
                          boxShadow: summOnCd ? undefined : `0 0 16px ${spellSpec.accentHex}66`,
                        }}
                      >
                        <MobaSummonerSpellSvg spellId={equippedId} className="w-9 h-9" />

                        {summOnCd && (
                          <div
                            className="absolute inset-0 pointer-events-none"
                            style={{
                              background: `conic-gradient(rgba(7, 10, 20, 0.85) ${summCdDeg}deg, transparent ${summCdDeg}deg)`,
                            }}
                          />
                        )}
                        {summOnCd && (
                          <span className="absolute inset-0 flex items-center justify-center font-mono-num text-xs font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                            {summCd < 10 ? summCd.toFixed(1) : Math.ceil(summCd)}
                          </span>
                        )}
                      </button>

                      {/* Corner Quick-Swap Button */}
                      <button
                        type="button"
                        tabIndex={-1}
                        data-testid="moba-summoner-swap-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          e.currentTarget.blur();
                          setSummonerPickerOpen((prev) => !prev);
                        }}
                        title={isEn ? 'Swap Summoner Spell' : 'Đổi Phép Bổ Trợ'}
                        aria-label={isEn ? 'Swap Summoner Spell' : 'Đổi Phép Bổ Trợ'}
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full border border-amber-300/85 bg-[#070b15] text-[10px] font-black text-amber-200 hover:bg-amber-400 hover:text-stone-950 flex items-center justify-center shadow cursor-pointer"
                      >
                        ⇄
                      </button>
                    </div>

                    <span
                      className="mt-1 px-1.5 py-[1px] rounded-full border bg-[#0d1323]/95 text-[9px] font-mono-num font-bold leading-none"
                      style={{
                        borderColor: `${spellSpec.accentHex}85`,
                        color: spellSpec.accentHex,
                      }}
                    >
                      [F]
                    </span>
                    <span className="mt-0.5 max-w-[60px] truncate text-center text-[9px] font-bold text-slate-200 leading-tight">
                      {isEn ? spellSpec.nameEn : spellSpec.nameVi}
                    </span>
                  </div>
                );
              })()}

              {/* Separate Compact [Y] [P] [F] Mastery Cluster */}
              {(conditionalSkills?.Y_awakened ||
                conditionalSkills?.P_desperation ||
                conditionalSkills?.F_finisher) && (
                <div className="flex flex-col gap-1 bg-[#070b15]/94 border border-stone-700/80 p-1.5 rounded-xl shadow-2xl shrink-0">
                  {conditionalSkills?.Y_awakened && (
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="slot-y-awakened"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onTriggerConditionalP1('Y_awakened');
                      }}
                      title={
                        isEn
                          ? `${getLocalizedSkillName('Y_awakened', conditionalSkills.Y_awakened.name, lang)} (Awakened ≤35% HP · ${usesRage?'100 rage':'35 energy'})`
                          : `${conditionalSkills.Y_awakened.name} (Thức Tỉnh ≤35% HP · ${usesRage?'100 nộ':'35 năng lượng'})`
                      }
                      aria-label={
                        isEn
                          ? `Awakened Super ${getLocalizedSkillName('Y_awakened', conditionalSkills.Y_awakened.name, lang)} (Key ${k(b.p1_awakened_super)})`
                          : `Siêu chiêu Thức Tỉnh ${conditionalSkills.Y_awakened.name} (Phím ${k(b.p1_awakened_super)})`
                      }
                      className={`flex items-center justify-between gap-2 px-2 py-0.5 rounded-md border w-[132px] xl:w-[172px] text-left cursor-pointer ${
                        hud.p1.isAwakened && (freeMeter || (usesRage ? hud.p1.rage >= 100 : (hud.p1.skillEnergy ?? 0) >= 35))
                          ? 'bg-amber-950/75 border-amber-400 text-amber-200'
                          : 'bg-[#0d1323]/80 border-stone-800 text-slate-400 opacity-65'
                      }`}
                    >
                      <PillArt art={specialArt(hud.p1.characterId, 'Y_awakened')} />
                      <span className="text-[10px] font-mono-num font-bold text-amber-300">
                        {/* a custom skill on the same key takes the key; the button still works */}
                        [{activeHudCustomSkills.some((sk) => sk.keyCode === b.p1_awakened_super) ? (isEn ? 'Click' : 'Nhấp') : k(b.p1_awakened_super)}]
                      </span>
                      <span className="text-[9px] leading-[1.05] font-semibold line-clamp-2 flex-1">{awakenedCaption}</span>
                    </button>
                  )}

                  {conditionalSkills?.P_desperation && (
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="slot-p-desperation"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onTriggerConditionalP1('P_desperation');
                      }}
                      title={
                        isEn
                          ? `${getLocalizedSkillName('P_desperation', conditionalSkills.P_desperation.name, lang)} (Desperation ≤15% HP · 1x Match)`
                          : `${conditionalSkills.P_desperation.name} (Đường Cùng ≤15% HP · 1x Match)`
                      }
                      aria-label={
                        isEn
                          ? `Desperation Skill ${getLocalizedSkillName('P_desperation', conditionalSkills.P_desperation.name, lang)} (Key ${k(b.p1_desperation)})`
                          : `Chiêu Đường Cùng ${conditionalSkills.P_desperation.name} (Phím ${k(b.p1_desperation)})`
                      }
                      className={`flex items-center justify-between gap-2 px-2 py-0.5 rounded-md border w-[132px] xl:w-[172px] text-left cursor-pointer ${
                        hud.p1.desperationReady && !hud.p1.desperationUsed
                          ? 'bg-rose-950/75 border-rose-400 text-rose-200'
                          : 'bg-[#0d1323]/80 border-stone-800 text-slate-400 opacity-65'
                      }`}
                    >
                      <PillArt art={specialArt(hud.p1.characterId, 'P_desperation')} />
                      <span className="text-[10px] font-mono-num font-bold text-rose-400">
                        [{k(b.p1_desperation)}]
                      </span>
                      <span className="text-[9px] leading-[1.05] font-semibold line-clamp-2 flex-1">
                        {hud.p1.desperationUsed
                          ? isEn
                            ? 'USED'
                            : 'ĐÃ DÙNG'
                          : desperationCaption}
                      </span>
                    </button>
                  )}

                  {conditionalSkills?.F_finisher && (
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="slot-f-finisher"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onTriggerConditionalP1('F_finisher');
                      }}
                      title={`${getLocalizedSkillName('F_finisher', conditionalSkills.F_finisher.name, lang)} (Combo ≥ 20 Hits)`}
                      aria-label={
                        isEn
                          ? `Combo Finisher ${getLocalizedSkillName('F_finisher', conditionalSkills.F_finisher.name, lang)} (Key ${k(b.p1_finisher)})`
                          : `Kết liễu Combo ${conditionalSkills.F_finisher.name} (Phím ${k(b.p1_finisher)})`
                      }
                      className={`flex items-center justify-between gap-2 px-2 py-0.5 rounded-md border w-[132px] xl:w-[172px] text-left cursor-pointer ${
                        hud.p1.comboFinisherReady
                          ? 'bg-yellow-950/75 border-yellow-400 text-yellow-200'
                          : 'bg-[#0d1323]/80 border-stone-800 text-slate-400 opacity-65'
                      }`}
                    >
                      <PillArt art={specialArt(hud.p1.characterId, 'F_finisher')} />
                      <span className="text-[10px] font-mono-num font-bold text-yellow-300">
                        {/* in the 5v5 this key casts the summoner spell */}
                        [{isMobaRift ? (isEn ? 'Click' : 'Nhấp') : k(b.p1_finisher)}]
                      </span>
                      <span className="text-[9px] leading-[1.05] font-semibold line-clamp-2 flex-1">{finisherCaption}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Unlimited Custom-Bound & Per-Form Skills + Extended One-Time Combos Dock */}
          {!dockCollapsed && (activeHudCustomSkills.length > 0 || activeComboSpecs.length > 0 || !!hud.p1.mixedTier) && (() => {
            const defaultVisibleCombos = isTraining ? 8 : 6;
            const displayedCombos = combosExpanded
              ? activeComboSpecs
              : activeComboSpecs.slice(0, defaultVisibleCombos);
            const hiddenComboCount = Math.max(0, activeComboSpecs.length - displayedCombos.length);

            return (
              <div
                data-testid="custom-skills-battle-dock"
                className="pointer-events-auto flex flex-col items-center gap-1 w-auto max-w-[min(96vw,1060px)] mt-0.5 bg-[#070b15]/94 border border-amber-400/35 px-2.5 py-1.5 rounded-xl shadow-2xl"
              >
                {activeHudCustomSkills.length > 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5 max-w-full max-h-[74px] overflow-y-auto">
                    {activeHudCustomSkills.map((sk) => {
                      const onCd = !freeMeter && sk.cooldown > 0.05;
                      const hasRage = freeMeter || sk.rageCost <= 0 || hud.p1.rage >= sk.rageCost;
                      const ready = !onCd && hasRage;
                      const cdPct = onCd
                        ? Math.min(100, Math.max(0, (sk.cooldown / Math.max(0.5, sk.maxCooldown)) * 100))
                        : 0;
                      const specMeta = getCustomSkillById(sk.skillId) as
                        | (CustomSkillSpec & {
                            formKey?: string;
                            formTier?: number;
                            formBadgeVi?: string;
                          })
                        | undefined;
                      const isFormSpecific = Boolean(
                        specMeta?.formKey ||
                          specMeta?.formTier !== undefined ||
                          (sk as { isFormSkill?: boolean }).isFormSkill
                      );

                      const localizedCustomName = getLocalizedSkillName(sk.skillId, sk.name, lang);
                      const localizedForm = getLocalizedFormName(hud.p1.formId, hud.p1.formName, lang);

                      return (
                        <button
                          key={sk.skillId}
                          type="button"
                          tabIndex={-1}
                          data-testid={`custom-skill-btn-${sk.skillId}`}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onTriggerCustomSkillP1?.(sk.skillId);
                          }}
                          title={
                            isEn
                              ? `${localizedCustomName} · Key [${k(sk.keyCode)}]${isFormSpecific ? ` · Form Skill (${localizedForm})` : ''} · ${sk.rageCost > 0 ? `${sk.rageCost} Rage` : '0 Rage'} · CD ${sk.maxCooldown}s`
                              : `${localizedCustomName} · Phím [${k(sk.keyCode)}]${isFormSpecific ? ` · Skill Dạng (${localizedForm})` : ''} · ${sk.rageCost > 0 ? `${sk.rageCost} Nộ` : '0 Nộ'} · Hồi ${sk.maxCooldown}s`
                          }
                          className={`relative overflow-hidden inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-bold transition-transform cursor-pointer shrink-0 ${
                            ready
                              ? 'hover:scale-[1.03] text-white'
                              : 'opacity-60 text-slate-400 border-slate-700 bg-slate-900/85'
                          }`}
                          style={
                            ready
                              ? {
                                  borderColor: `${sk.accentHex}cc`,
                                  backgroundColor: `${sk.accentHex}22`,
                                  boxShadow: `0 0 10px ${sk.accentHex}30`,
                                }
                              : undefined
                          }
                        >
                          {onCd && (
                            <span
                              aria-hidden="true"
                              className="absolute bottom-0 left-0 h-[2px] bg-amber-400/80 pointer-events-none"
                              style={{ width: `${100 - cdPct}%` }}
                            />
                          )}
                          <PillArt art={shopSkillArt(sk.skillId)} big />
                          <span
                            className="px-1.5 py-0.5 rounded font-mono-num text-[10px] font-black text-stone-950 leading-none"
                            style={{ backgroundColor: ready ? sk.accentHex : '#64748b' }}
                          >
                            {k(sk.keyCode)}
                          </span>
                          {isFormSpecific && (
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-amber-300 shrink-0"
                              title={isEn ? `Form skill: ${localizedForm}` : `Skill dạng ${localizedForm}`}
                            />
                          )}
                          <span className="max-w-[116px] truncate leading-tight">{localizedCustomName}</span>
                          {/* always there and always as wide: a number that comes and goes made the whole bar jump */}
                          <span className="min-w-[28px] text-right font-mono-num text-[10px] text-amber-300 leading-none">
                            {onCd ? `${sk.cooldown.toFixed(1)}s` : sk.rageCost > 0 ? `${sk.rageCost}${isEn ? 'R' : 'N'}` : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {(activeComboSpecs.length > 0 || !!hud.p1.mixedTier) && (
                  <div
                    data-testid="equipped-combos-hud-strip"
                    className={`flex flex-wrap items-center justify-center gap-1 max-w-full ${
                      activeHudCustomSkills.length > 0 ? 'pt-1 border-t border-white/10' : ''
                    }`}
                  >
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-400/15 text-[9px] font-impact uppercase tracking-wider text-amber-300 shrink-0">
                      <Zap className="w-2.5 h-2.5" />
                      Combo
                    </span>
                    {!!hud.p1.mixedTier && (
                      <span className="rounded-md border border-cyan-300/40 bg-cyan-950/70 px-2 py-1 text-[11px] font-bold text-cyan-100">
                        {isEn ? 'LMB/RMB' : 'Trái/Phải'} ×1–{hud.p1.mixedTier} → {k(b.p1_skill1)}/{k(b.p1_skill2)}/{k(b.p1_awaken)} ×1–{hud.p1.mixedTier}
                      </span>
                    )}
                    {displayedCombos.map((combo) => (
                      <span
                        key={combo.id}
                        data-testid={`hud-combo-chip-${combo.id}`}
                        title={`${isEn ? combo.nameEn : combo.name} (${comboSteps(combo.keys, isEn, b).join(' → ')}) · +${combo.bonusDamage} DMG`}
                        className="px-1.5 py-0.5 rounded-md border text-[11px] font-sans font-bold whitespace-nowrap shrink-0"
                        style={{
                          borderColor: `${combo.accentHex}88`,
                          color: combo.accentHex,
                          backgroundColor: `${combo.accentHex}18`,
                        }}
                      >
                        {comboSteps(combo.keys, isEn, b).join(' → ')}
                      </span>
                    ))}
                    {(hiddenComboCount > 0 || combosExpanded) && (
                      <button
                        type="button"
                        tabIndex={-1}
                        data-testid="toggle-hud-combos-expand"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          setCombosExpanded((v) => !v);
                        }}
                        className="px-1.5 py-0.5 rounded border border-slate-600 bg-slate-900/90 hover:border-amber-300 text-[9px] font-mono-num font-bold text-slate-200 cursor-pointer shrink-0"
                      >
                        {combosExpanded
                          ? isEn
                            ? 'Collapse'
                            : 'Thu gọn'
                          : isEn
                            ? `+${hiddenComboCount} combos`
                            : `+${hiddenComboCount} chuỗi`}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}
      {/* Training Lab Visual Map Picker Modal (11 Arenas, 16:9 Preview Cards) */}
      {isTraining && !dockCollapsed && labExpanded && mapPickerOpen && (
        <div
          className="fixed inset-0 z-[75] pointer-events-auto flex items-center justify-center bg-slate-950/92 p-3 sm:p-5"
          onClick={() => setMapPickerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? 'Select Arena Map' : 'Chọn Bản Đồ Đấu Trường'}
        >
          <div
            data-testid="lab-map-picker-popover"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[86vh] rounded-2xl border border-amber-400/50 bg-[#070b17]/98 shadow-[0_24px_64px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-slate-800/90 flex items-center justify-between gap-3 bg-gradient-to-r from-[#0b1224] via-[#101932] to-[#0b1224]">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-400/50 bg-amber-400/15 text-amber-300">
                  <MapPin className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-impact text-sm sm:text-base uppercase tracking-wider text-amber-300 truncate">
                    {isEn
                      ? `Select Training Arena (${TRAINING_STAGE_LIST.length} Worlds)`
                      : `Chọn Đấu Trường Huấn Luyện (${TRAINING_STAGE_LIST.length} Bản Đồ)`}
                  </h3>
                  <p className="text-[11px] text-slate-400 truncate">
                    {isEn ? 'Current:' : 'Đang chọn:'}{' '}
                    <span className="text-slate-200 font-semibold">{stageLabel(hud.stage)}</span> ·{' '}
                    {isEn ? 'Press ESC or backdrop to close' : 'Nhấn ESC hoặc nền tối để đóng'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setMapPickerOpen(false);
                }}
                aria-label={isEn ? 'Close arena picker' : 'Đóng bảng chọn bản đồ'}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-700 bg-[#0d1323] hover:border-amber-400/60 text-xs font-impact uppercase tracking-wider text-slate-300 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                <span>{isEn ? 'Close' : 'Đóng'}</span>
              </button>
            </div>

            <div className="p-3.5 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
              {TRAINING_STAGE_LIST.map((stId) => {
                const selected = hud.stage === stId;
                const meta = STAGE_VISUAL_META[stId];
                const thumbFailed = Boolean(failedMapThumbs[stId]);
                const localizedSubtitle = isEn
                  ? meta?.subtitleEn ?? STAGE_SUBTITLES[stId]
                  : STAGE_SUBTITLES[stId];
                return (
                  <button
                    key={stId}
                    type="button"
                    tabIndex={-1}
                    data-testid={`lab-map-card-${stId}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSetStage(stId);
                      setMapPickerOpen(false);
                    }}
                    title={`${stageLabel(stId)} — ${localizedSubtitle}`}
                    className={`group relative aspect-video w-full rounded-xl overflow-hidden border text-left cursor-pointer transition-all ${
                      selected
                        ? 'border-amber-400 ring-2 ring-amber-400/50 shadow-[0_0_22px_rgba(251,191,36,0.4)]'
                        : 'border-slate-700/85 hover:border-amber-300/70 hover:scale-[1.015]'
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
                          backgroundImage: `radial-gradient(circle at 75% 25%, ${
                            meta?.accent ?? '#fbbf24'
                          }55, transparent 58%)`,
                        }}
                      />
                    )}
                    {!thumbFailed && (
                      <img
                        src={meta?.artworkPath ?? `/assets/maps/map_${stId}.jpg`}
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
                    <div className="absolute inset-0 bg-gradient-to-t from-[#040711]/95 via-[#040711]/30 to-black/30" />

                    <div className="relative z-10 h-full p-2 flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-1">
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-950/92 border border-white/15 text-[9px] font-bold uppercase tracking-wide text-slate-200 truncate max-w-[68%]">
                          {isEn ? meta?.arcPillEn ?? stId : meta?.arcPill ?? stId}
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
                          className={`font-impact text-xs uppercase tracking-wide leading-tight truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
                            selected ? 'text-amber-300' : 'text-white group-hover:text-amber-200'
                          }`}
                        >
                          {stageLabel(stId)}
                        </div>
                        <div className="text-[9px] text-slate-300/85 truncate mt-0.5">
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

      {/* Interactive Per-Map In-Match Combat Guide (1v1 / 2v2 / 3v3) */}
      <InMatchCombatGuide
        open={
          combatGuideOpen &&
          !hud.cinematic?.active &&
          !hud.tacticalShopOpen &&
          hud.phase === 'playing'
        }
        bucket={activeCombatBucket}
        isBotMatch={Boolean(hud.botPractice)}
        bindings={b}
        // Under the hero panels; in the tower arena also under the two partners and their keys.
        // In the 5v5 under the map, or on a tall screen beside the left column, which is full there.
        place={
          isMobaRift
            ? leftColumnTight
              ? { top: Math.round(18 + 272 * mobaMinimapScale), below: 112 }
              : { left: Math.round(24 + 294 * hudScale), top: 250, below: Math.max(112, Math.min(230, viewport.h - 655)) }
            : activeCombatBucket === 'arena3v3'
              ? { top: Math.round(20 + 262 * hudScale), below: 112 }
              : { top: Math.round(20 + 198 * hudScale), below: activeCombatBucket === '2v2' ? 200 : 120 }
        }
        onClose={() => setCombatGuideOpen(false)}
      />
    </div>
  );
});
