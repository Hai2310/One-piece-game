import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  ArrowLeft,
  Camera,
  Check,
  Copy,
  Crown,
  Eye,
  Flame,
  LogOut,
  Pencil,
  RefreshCw,
  ScrollText,
  Search,
  Shield,
  Sparkles,
  Star,
  Swords,
  Trophy,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  ALL_FIGHTER_IDS,
  FIGHTER_CATALOG,
  getVipTierMeta,
  type ExcitementTier,
  type FighterId,
} from '../../shared/economyCatalog';
import {
  INITIAL_BOUNTY_ELO,
  formatBountyCompact,
  getBountyTierMeta,
  getBountyTierProgress,
} from '../../shared/combatConstants';
import { getPetById } from '../../shared/petsCatalog';
import {
  computeRankedProgress,
  getRankFromRp,
  getRankName,
  getRankStarsText,
  normalizeRankedRp,
  readRankedRp,
  readTopPlace,
  type RankedProgressState,
  type RankedQueueMode,
  type ResolvedRankInfo,
} from '../../shared/rankedLadder';
import { getHeroMasteryState, getMasteryName } from '../../shared/heroMastery';
import {
  ALL_SHIP_IDS,
  DEFAULT_STARTER_SHIP_ID,
  SHIPS_CATALOG,
  clampShipLevel,
  isValidShipId,
  type ShipCatalogEntry,
  type ShipId,
} from '../../shared/shipsCatalog';
import { liveOpsClient } from '../network/LiveOpsClient';
import {
  dispatchOpenAccountProgression,
  resolveAccountProgressionSummary,
  type AccountProgressionSummary,
  type ProfileWithAccountProgression,
} from '../network/progressionApi';
import { MAX_ACCOUNT_LEVEL } from '../../shared/accountProgressionCatalog';
import { loadStorySagaProgress } from '../game/specialModesCatalog';
import { toast } from 'sonner';
import { useI18n } from '../i18n';
import {
  ensurePureEnglish,
  getLocalizedFighterEpithet,
  getLocalizedFighterName,
  getLocalizedModeLabel,
  getLocalizedPetName,
  getLocalizedServerNotice,
  getLocalizedShipName,
} from '../i18n/catalogLocalization';
import { CharacterPortrait, getCharacterPortraitSrc } from './FighterEmblem';
import { AvatarPickerModal, UserAvatarImage } from './AvatarPickerModal';
import { VipAvatarFrame } from './VipAvatarFrame';
import { resolveAvatarFrameDefinition, resolveProfileBannerTheme } from '../../shared/profileCustomization';
import { PetPortraitSvg } from './PetSanctuaryModal';
import { RankEmblem, RankName, RankStars, getLocalizedRankTier, rankBadgeSrc } from './RankEmblem';
import { MasteryBadge } from './heroes/MasteryBadge';
import { NavalShipHelmIcon, resolveShipArtworkPath } from './ShipDockModal';
import {
  INSPECT_PLAYER_PROFILE_EVENT,
  OPEN_FRIENDS_HUB_EVENT,
  addFriendByTarget,
  respondFriendRequest,
  buildCardFromLocalProfile,
  fetchFriendsHub,
  fetchPlayerDossier,
  removeFriendByUid,
  searchPirates,
  sortFriendsOnlineFirst,
  updateFavoriteHeroes,
  type FriendSummaryCard,
  type PlayerProfileDossier,
  type ProfileMatchHistoryItem,
  type SignatureHeroEntry,
} from '../social/playerProfileClient';

export interface FriendsAndProfileModalProps {
  open: boolean;
  initialMode?: 'FRIENDS' | 'MY_PROFILE';
  initialTargetUidOrName?: string | null;
  currentUid?: string | null;
  activePrivateRoomCode?: string | null;
  onClose: () => void;
  onInviteToRoom?: (targetUid: string, username: string) => void;
  onCreateRoomAndInvite?: (targetUid: string, username: string) => void;
}

type ActiveModalView = 'FRIENDS' | 'DOSSIER';
type FriendsSubTab = 'MY_FRIENDS' | 'SUGGESTED';

const TIER_BADGE_STYLES: Record<ExcitementTier, string> = {
  'SSS+':
    'bg-gradient-to-r from-rose-600 via-amber-500 to-yellow-300 text-slate-950 border-yellow-200 shadow-[0_0_12px_rgba(251,191,36,0.45)]',
  SSS: 'bg-gradient-to-r from-amber-500 to-rose-500 text-white border-amber-300/80',
  SS: 'bg-gradient-to-r from-fuchsia-600 to-purple-500 text-white border-fuchsia-300/70',
  S: 'bg-gradient-to-r from-amber-500/90 to-yellow-500/90 text-slate-950 border-amber-200/80',
  A: 'bg-sky-500/25 text-sky-200 border-sky-400/60',
  B: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/60',
  C: 'bg-slate-600/40 text-slate-200 border-slate-400/50',
};

function getCanonBountyTierStyle(tierIdRaw: string): {
  textClass: string;
  pillClass: string;
} {
  if (tierIdRaw === 'PIRATE_KING') {
    return {
      textClass: 'text-amber-300',
      pillClass: 'border-amber-300/65 bg-amber-500/15 text-amber-200',
    };
  }
  if (tierIdRaw === 'EMPEROR') {
    return {
      textClass: 'text-rose-400',
      pillClass: 'border-rose-400/60 bg-rose-500/15 text-rose-200',
    };
  }
  if (tierIdRaw === 'FIFTH_EMPEROR' || tierIdRaw === 'COMMANDER') {
    return {
      textClass: 'text-orange-400',
      pillClass: 'border-orange-400/55 bg-orange-500/15 text-orange-200',
    };
  }
  if (tierIdRaw === 'WARLORD') {
    return {
      textClass: 'text-violet-400',
      pillClass: 'border-violet-400/55 bg-violet-500/15 text-violet-200',
    };
  }
  if (tierIdRaw === 'SUPERNOVA') {
    return {
      textClass: 'text-sky-400',
      pillClass: 'border-sky-400/55 bg-sky-500/15 text-sky-200',
    };
  }
  if (tierIdRaw === 'RISING_STAR') {
    return {
      textClass: 'text-cyan-300',
      pillClass: 'border-cyan-400/55 bg-cyan-500/15 text-cyan-200',
    };
  }
  return {
    textClass: 'text-slate-300',
    pillClass: 'border-slate-500/55 bg-slate-800/75 text-slate-200',
  };
}

const RANKED_QUEUE_DISPLAY: ReadonlyArray<{
  mode: RankedQueueMode;
  labelVi: string;
  labelEn: string;
}> = [
  { mode: 'RANKED_1V1', labelVi: '1v1', labelEn: '1v1' },
  { mode: 'RANKED_1V1_TEAM_RELAY', labelVi: '1v1 tiếp sức', labelEn: '1v1 relay' },
  { mode: 'TREASURE_RUSH_2V2', labelVi: '2v2', labelEn: '2v2' },
  { mode: 'RANKED_3V3', labelVi: '5v5', labelEn: '5v5' },
];

/** Rank of a captain as the server sent it. `rp` is null when it said nothing: then no rank is drawn. */
interface CaptainRank {
  rp: number | null;
  rank: ResolvedRankInfo;
  topPlace: number | null;
  /** With the bounty gates, for the road to Yonko. */
  gate: RankedProgressState;
  queues: Record<RankedQueueMode, number> | null;
}

interface CaptainShipTelemetry {
  equippedShipId: ShipId;
  equippedShipLevel: number;
  ownedShipsCount?: number;
}

type OptionalShipFields = {
  equippedShipId?: string | null;
  equippedShipLevel?: number;
  ownedShipsCount?: number;
  shipLevels?: Record<string, number>;
  ownedShips?: string[];
  accountLevel?: number;
  accountXp?: number;
  clearedStoryIslands?: number[];
  clearedStoryIslandsCount?: number;
  ownedFightersCount?: number;
  ownedSkinsCount?: number;
  avatarFrameId?: string;
};

interface CaptainProgressionTelemetry {
  accountLevel?: number;
  accountXp?: number;
  clearedStoryIslands?: number[];
  clearedStoryIslandsCount?: number;
  ownedFightersCount?: number;
  ownedSkinsCount?: number;
  avatarFrameId?: string;
}

function parseNonNegIntOpt(v: unknown): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
    return Math.floor(v);
  }
  return undefined;
}

function parseRawCaptainProgression(
  raw: unknown
): { uid: string; progression: CaptainProgressionTelemetry } | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  const uid =
    typeof rec.uid === 'string' && rec.uid.trim()
      ? rec.uid.trim()
      : typeof rec.id === 'string' && rec.id.trim()
        ? rec.id.trim()
        : '';
  if (!uid) return null;

  const accountLevel =
    typeof rec.accountLevel === 'number' && Number.isFinite(rec.accountLevel)
      ? Math.max(1, Math.min(MAX_ACCOUNT_LEVEL, Math.floor(rec.accountLevel)))
      : undefined;
  const accountXp = parseNonNegIntOpt(rec.accountXp);
  const clearedStoryIslands = Array.isArray(rec.clearedStoryIslands)
    ? rec.clearedStoryIslands
        .map((n) => Math.floor(Number(n)))
        .filter((n) => Number.isFinite(n) && n >= 1 && n <= 8)
    : undefined;
  const clearedStoryIslandsCount = parseNonNegIntOpt(rec.clearedStoryIslandsCount);
  const ownedFightersCount = parseNonNegIntOpt(rec.ownedFightersCount);
  const ownedSkinsCount = parseNonNegIntOpt(rec.ownedSkinsCount);
  const avatarFrameId =
    typeof rec.avatarFrameId === 'string' && rec.avatarFrameId.trim()
      ? rec.avatarFrameId.trim()
      : undefined;

  if (
    accountLevel === undefined &&
    accountXp === undefined &&
    clearedStoryIslands === undefined &&
    clearedStoryIslandsCount === undefined &&
    ownedFightersCount === undefined &&
    ownedSkinsCount === undefined &&
    avatarFrameId === undefined
  ) {
    return null;
  }
  return {
    uid,
    progression: {
      accountLevel,
      accountXp,
      clearedStoryIslands,
      clearedStoryIslandsCount,
      ownedFightersCount,
      ownedSkinsCount,
      avatarFrameId,
    },
  };
}

function parseRawCaptainShip(raw: unknown): { uid: string; ship: CaptainShipTelemetry } | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  const uid =
    typeof rec.uid === 'string' && rec.uid.trim()
      ? rec.uid.trim()
      : typeof rec.id === 'string' && rec.id.trim()
        ? rec.id.trim()
        : '';
  if (!uid) return null;

  const rawShipId = rec.equippedShipId;
  const equippedShipId: ShipId = isValidShipId(rawShipId) ? rawShipId : DEFAULT_STARTER_SHIP_ID;
  const shipLevelsRec =
    rec.shipLevels && typeof rec.shipLevels === 'object' && !Array.isArray(rec.shipLevels)
      ? (rec.shipLevels as Record<string, unknown>)
      : {};
  const rawLv = rec.equippedShipLevel ?? shipLevelsRec[equippedShipId] ?? 1;
  const equippedShipLevel = clampShipLevel(typeof rawLv === 'number' ? rawLv : Number(rawLv) || 1);
  const ownedShipsCount =
    typeof rec.ownedShipsCount === 'number' && Number.isFinite(rec.ownedShipsCount)
      ? Math.max(1, Math.min(ALL_SHIP_IDS.length, Math.floor(rec.ownedShipsCount)))
      : Array.isArray(rec.ownedShips)
        ? Math.max(1, Math.min(ALL_SHIP_IDS.length, rec.ownedShips.length))
        : undefined;

  return {
    uid,
    ship: {
      equippedShipId,
      equippedShipLevel,
      ownedShipsCount,
    },
  };
}

function formatDurationCompact(durationSec: number | null, isEn: boolean): string {
  if (!durationSec || durationSec <= 0) return '';
  const mins = Math.floor(durationSec / 60);
  const secs = durationSec % 60;
  if (mins <= 0) return `${secs}s`;
  return `${mins}${isEn ? 'm' : 'p'} ${String(secs).padStart(2, '0')}s`;
}

function copyTextSafe(value: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    return navigator.clipboard
      .writeText(value)
      .then(() => true)
      .catch(() => fallbackExecCopy(value));
  }
  return Promise.resolve(fallbackExecCopy(value));
}

function fallbackExecCopy(value: string): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const ta = document.createElement('textarea');
    ta.value = value;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Animated Circular SVG Progress Ring Gauge for Win Rate (`0%..100%`)
 */
const WinRateRingGauge: React.FC<{
  winRatePct: number;
  wins: number;
  losses: number;
  isEn: boolean;
}> = ({ winRatePct, wins, losses, isEn }) => {
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradId = `wr-ring-${rawId}`;
  const clamped = Math.max(0, Math.min(100, Number.isFinite(winRatePct) ? winRatePct : 0));
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex items-center gap-3 min-w-0">
      <div className="relative w-20 h-20 shrink-0">
        <svg viewBox="0 0 96 96" className="w-full h-full -rotate-90 overflow-visible">
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#34d399" />
              <stop offset="55%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#f97316" />
            </linearGradient>
          </defs>
          <circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            stroke="rgba(148, 163, 184, 0.18)"
            strokeWidth="8.5"
          />
          <circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth="8.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-[stroke-dashoffset] duration-700 ease-out drop-shadow-[0_0_8px_rgba(251,191,36,0.45)]"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="font-mono-num font-black text-base text-amber-200 leading-none">
            {clamped}%
          </span>
          <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-300/90 mt-0.5">
            Win Rate
          </span>
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300/90 truncate">
          {isEn ? 'Win Rate' : 'Tỷ Lệ Thắng'}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-bold">
          <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-mono-num">
            {isEn ? `W ${wins}` : `Thắng ${wins}`}
          </span>
          <span className="px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/35 text-rose-200 font-mono-num">
            {isEn ? `L ${losses}` : `Bại ${losses}`}
          </span>
        </div>
      </div>
    </div>
  );
};

export const FriendsAndProfileModal: React.FC<FriendsAndProfileModalProps> = ({
  open,
  initialMode = 'FRIENDS',
  initialTargetUidOrName = null,
  currentUid = null,
  activePrivateRoomCode = null,
  onClose,
  onInviteToRoom,
  onCreateRoomAndInvite,
}) => {
  const { lang, isEn } = useI18n();
  const [eventTriggeredOpen, setEventTriggeredOpen] = useState(false);
  const [activeView, setActiveView] = useState<ActiveModalView>(
    initialTargetUidOrName || initialMode === 'MY_PROFILE' ? 'DOSSIER' : 'FRIENDS'
  );
  const [friendsSubTab, setFriendsSubTab] = useState<FriendsSubTab>('MY_FRIENDS');

  // Local profile live subscription fallback
  const [localProfile, setLocalProfile] = useState(() => liveOpsClient.getProfile());
  const [logoutBusy, setLogoutBusy] = useState(false);
  const isSignedInAccount = Boolean(localProfile && !localProfile.isGuest);

  // Friends Hub State
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [hubLoading, setHubLoading] = useState(false);
  const [myCard, setMyCard] = useState<FriendSummaryCard>(() =>
    buildCardFromLocalProfile(liveOpsClient.getProfile())
  );

  useEffect(() => {
    return liveOpsClient.subscribeProfile((p) => {
      setLocalProfile(p);
      setMyCard(buildCardFromLocalProfile(p));
    });
  }, []);

  const resolvedSelfUid = currentUid ?? localProfile?.uid ?? null;
  const [friends, setFriends] = useState<FriendSummaryCard[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<FriendSummaryCard[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<FriendSummaryCard[]>([]);
  const [suggested, setSuggested] = useState<FriendSummaryCard[]>([]);
  const [shipTelemetryByUid, setShipTelemetryByUid] = useState<
    Record<string, CaptainShipTelemetry>
  >({});
  const [progressionTelemetryByUid, setProgressionTelemetryByUid] = useState<
    Record<string, CaptainProgressionTelemetry>
  >({});

  const mergeRawShipItems = useCallback((items: readonly unknown[]) => {
    const additions: Record<string, CaptainShipTelemetry> = {};
    const progAdditions: Record<string, CaptainProgressionTelemetry> = {};
    let count = 0;
    let progCount = 0;
    for (const item of items) {
      const parsed = parseRawCaptainShip(item);
      if (parsed) {
        additions[parsed.uid] = {
          ...additions[parsed.uid],
          ...parsed.ship,
        };
        count += 1;
      }
      const parsedProg = parseRawCaptainProgression(item);
      if (parsedProg) {
        progAdditions[parsedProg.uid] = {
          ...progAdditions[parsedProg.uid],
          ...parsedProg.progression,
        };
        progCount += 1;
      }
    }
    if (count > 0) {
      setShipTelemetryByUid((prev) => {
        const next = { ...prev };
        for (const [uid, meta] of Object.entries(additions)) {
          next[uid] = {
            equippedShipId: meta.equippedShipId,
            equippedShipLevel: meta.equippedShipLevel,
            ownedShipsCount: meta.ownedShipsCount ?? prev[uid]?.ownedShipsCount,
          };
        }
        return next;
      });
    }
    if (progCount > 0) {
      setProgressionTelemetryByUid((prev) => {
        const next = { ...prev };
        for (const [uid, meta] of Object.entries(progAdditions)) {
          next[uid] = {
            accountLevel: meta.accountLevel ?? prev[uid]?.accountLevel,
            accountXp: meta.accountXp ?? prev[uid]?.accountXp,
            clearedStoryIslands: meta.clearedStoryIslands ?? prev[uid]?.clearedStoryIslands,
            clearedStoryIslandsCount:
              meta.clearedStoryIslandsCount ?? prev[uid]?.clearedStoryIslandsCount,
            ownedFightersCount: meta.ownedFightersCount ?? prev[uid]?.ownedFightersCount,
            ownedSkinsCount: meta.ownedSkinsCount ?? prev[uid]?.ownedSkinsCount,
            avatarFrameId: meta.avatarFrameId ?? prev[uid]?.avatarFrameId,
          };
        }
        return next;
      });
    }
  }, []);

  const resolveCaptainProgression = useCallback(
    (
      entity: { uid: string; bountyElo: number; wins?: number; winStreak?: number } & OptionalShipFields,
      isSelfEntity = false
    ): AccountProgressionSummary => {
      const cached = progressionTelemetryByUid[entity.uid];
      const selfProfile = isSelfEntity
        ? (localProfile as ProfileWithAccountProgression | null)
        : null;
      const localClearedChapters = isSelfEntity ? loadStorySagaProgress().clearedChapters : [];
      const effectiveWins = entity.wins ?? selfProfile?.wins ?? 0;
      const fallbackWinsXp = Math.max(0, Math.floor(effectiveWins * 95));

      const explicitCleared =
        entity.clearedStoryIslands ??
        (isSelfEntity ? selfProfile?.clearedStoryIslands : undefined) ??
        cached?.clearedStoryIslands;
      const fallbackClearedFromCount =
        (!explicitCleared || explicitCleared.length === 0) &&
        (entity.clearedStoryIslandsCount ?? cached?.clearedStoryIslandsCount ?? 0) > 0
          ? Array.from(
              {
                length: Math.min(
                  8,
                  Math.max(0, entity.clearedStoryIslandsCount ?? cached?.clearedStoryIslandsCount ?? 0)
                ),
              },
              (_, idx) => idx + 1
            )
          : explicitCleared;

      return resolveAccountProgressionSummary(
        {
          ...(selfProfile ?? {}),
          bountyElo: isSelfEntity
            ? (selfProfile?.bountyElo ?? entity.bountyElo)
            : entity.bountyElo,
          wins: effectiveWins,
          winStreak: entity.winStreak ?? selfProfile?.winStreak ?? 0,
          accountLevel:
            entity.accountLevel ??
            (isSelfEntity ? selfProfile?.accountLevel : undefined) ??
            cached?.accountLevel,
          accountXp:
            entity.accountXp ??
            (isSelfEntity ? selfProfile?.accountXp : undefined) ??
            cached?.accountXp ??
            fallbackWinsXp,
          clearedStoryIslands: fallbackClearedFromCount,
        },
        localClearedChapters
      );
    },
    [localProfile, progressionTelemetryByUid]
  );

  const resolveCaptainRank = useCallback(
    (
      entity: {
        bountyElo: number;
        rankedRp: number | null | Record<RankedQueueMode, number>;
        topPlace: number | null;
      },
      isSelfEntity = false
    ): CaptainRank => {
      const self = isSelfEntity ? localProfile : null;
      const points = self?.rankedRp ?? entity.rankedRp;
      const rp = readRankedRp(points);
      return {
        rp,
        rank: getRankFromRp(rp ?? 0),
        topPlace: readTopPlace(self?.topRank) ?? entity.topPlace,
        gate: computeRankedProgress(rp ?? 0, self?.bountyElo ?? entity.bountyElo),
        queues: points && typeof points === 'object' ? normalizeRankedRp(points) : null,
      };
    },
    [localProfile]
  );

  const resolveCaptainCollectionStats = useCallback(
    (
      entity: { uid: string } & OptionalShipFields,
      isSelfEntity: boolean,
      progression: AccountProgressionSummary
    ): {
      ownedFightersCount: number;
      ownedSkinsCount: number;
      clearedIslandsCount: number;
    } => {
      const cached = progressionTelemetryByUid[entity.uid];
      const ownedFightersCount = Math.min(
        ALL_FIGHTER_IDS.length,
        Math.max(
          1,
          entity.ownedFightersCount ??
            cached?.ownedFightersCount ??
            (isSelfEntity && Array.isArray(localProfile?.ownedFighters)
              ? localProfile.ownedFighters.length
              : 1)
        )
      );
      const ownedSkinsCount = Math.max(
        1,
        entity.ownedSkinsCount ??
          cached?.ownedSkinsCount ??
          (isSelfEntity && Array.isArray(localProfile?.ownedSkins)
            ? localProfile.ownedSkins.length
            : 1)
      );
      const clearedIslandsCount = Math.min(
        8,
        Math.max(
          progression.effectiveClearedIslands.length,
          entity.clearedStoryIslandsCount ?? cached?.clearedStoryIslandsCount ?? 0
        )
      );
      return {
        ownedFightersCount,
        ownedSkinsCount,
        clearedIslandsCount,
      };
    },
    [localProfile, progressionTelemetryByUid]
  );

  const resolveCaptainFlagship = useCallback(
    (
      entity: { uid: string } & OptionalShipFields,
      isSelfEntity = false
    ): {
      shipId: ShipId;
      shipEntry: ShipCatalogEntry;
      shipLevel: number;
      ownedShipsCount: number;
    } => {
      const cached = shipTelemetryByUid[entity.uid];
      const selfShipId =
        isSelfEntity && localProfile?.equippedShipId && isValidShipId(localProfile.equippedShipId)
          ? localProfile.equippedShipId
          : null;

      const resolvedId: ShipId =
        entity.equippedShipId && isValidShipId(entity.equippedShipId)
          ? entity.equippedShipId
          : selfShipId ?? cached?.equippedShipId ?? DEFAULT_STARTER_SHIP_ID;

      const rawEntityLv =
        entity.equippedShipLevel ?? entity.shipLevels?.[resolvedId];
      const selfLv =
        isSelfEntity && localProfile?.shipLevels?.[resolvedId]
          ? localProfile.shipLevels[resolvedId]
          : undefined;

      const shipLevel = clampShipLevel(
        rawEntityLv ?? selfLv ?? cached?.equippedShipLevel ?? 1
      );

      const ownedShipsCount = Math.max(
        1,
        Math.min(
          ALL_SHIP_IDS.length,
          entity.ownedShipsCount ??
            (Array.isArray(entity.ownedShips) ? entity.ownedShips.length : undefined) ??
            (isSelfEntity && Array.isArray(localProfile?.ownedShips)
              ? localProfile.ownedShips.length
              : undefined) ??
            cached?.ownedShipsCount ??
            1
        )
      );

      return {
        shipId: resolvedId,
        shipEntry: SHIPS_CATALOG[resolvedId] ?? SHIPS_CATALOG[DEFAULT_STARTER_SHIP_ID],
        shipLevel,
        ownedShipsCount,
      };
    },
    [localProfile, shipTelemetryByUid]
  );

  // Search State (250ms live debounce + instant button)
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<FriendSummaryCard[]>([]);
  const [hasSearchedOnce, setHasSearchedOnce] = useState(false);
  const searchSeqRef = useRef(0);

  // Dossier State
  const [dossierTarget, setDossierTarget] = useState<string | null>(
    initialTargetUidOrName ?? (initialMode === 'MY_PROFILE' ? 'me' : null)
  );
  const [dossierLoading, setDossierLoading] = useState(false);
  const [dossierError, setDossierError] = useState<string | null>(null);
  const [dossier, setDossier] = useState<PlayerProfileDossier | null>(null);

  // Favorite 3 Heroes Picker State
  const [favPickerOpen, setFavPickerOpen] = useState(false);
  const [favDraftIds, setFavDraftIds] = useState<FighterId[]>([]);
  const [favSearchText, setFavSearchText] = useState('');
  const [favFilterOwnedOnly, setFavFilterOwnedOnly] = useState(false);
  const [favSaving, setFavSaving] = useState(false);

  // Action busy / confirm / toast feedback
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toastNotice, setToastNotice] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const isEffectiveOpen = open || eventTriggeredOpen;

  const showToast = useCallback((kind: 'success' | 'error', text: string) => {
    setToastNotice({ kind, text });
    if (typeof window !== 'undefined') {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToastNotice(null);
      }, 3400);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleCloseAll = useCallback(() => {
    setFavPickerOpen(false);
    setConfirmRemoveUid(null);
    setEventTriggeredOpen(false);
    onClose();
  }, [onClose]);

  const handleLogoutAccount = useCallback(async () => {
    if (logoutBusy) return;
    setLogoutBusy(true);
    try {
      const guestProfile = await liveOpsClient.logoutToGuest();
      setLocalProfile(guestProfile);
      setMyCard(buildCardFromLocalProfile(guestProfile));
      setFriends([]);
      setIncomingRequests([]);
      setDossier(null);
      toast.success(
        isEn ? 'Signed out successfully!' : 'Đã đăng xuất tài khoản thành công!'
      );
      handleCloseAll();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : isEn
            ? 'Unable to sign out right now.'
            : 'Không thể đăng xuất tài khoản lúc này.';
      toast.error(msg);
      showToast('error', msg);
    } finally {
      setLogoutBusy(false);
    }
  }, [handleCloseAll, isEn, logoutBusy, showToast]);

  const loadFriendsHubData = useCallback(async () => {
    setHubLoading(true);
    try {
      const snap = await fetchFriendsHub();
      setMyCard(snap.myProfileCard);
      setFriends(snap.friends);
      setIncomingRequests(snap.incomingRequests);
      setOutgoingRequests(snap.outgoingRequests);
      setSuggested(snap.suggested);

      // Hydrate exact equippedShipId & equippedShipLevel from raw hub payload
      void fetch('/api/friends/hub', {
        method: 'GET',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((raw: Record<string, unknown> | null) => {
          if (!raw) return;
          const items: unknown[] = [];
          if (raw.myProfileCard) items.push(raw.myProfileCard);
          if (Array.isArray(raw.friends)) items.push(...raw.friends);
          if (Array.isArray(raw.incomingRequests)) items.push(...raw.incomingRequests);
          if (Array.isArray(raw.outgoingRequests)) items.push(...raw.outgoingRequests);
          if (Array.isArray(raw.suggested)) items.push(...raw.suggested);
          mergeRawShipItems(items);
        })
        .catch(() => {
          // Non-fatal fallback uses localProfile / starter ship
        });
    } catch (err) {
      setMyCard(buildCardFromLocalProfile(liveOpsClient.getProfile()));
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : isEn
            ? 'Unable to load Pirate Friends Hub.'
            : 'Không thể tải danh sách Hạm Đội Bạn Bè.'
      );
    } finally {
      setHubLoading(false);
    }
  }, [isEn, mergeRawShipItems, showToast]);

  const loadDossierData = useCallback(
    async (target: string | null) => {
      const effective = target && target.trim().length > 0 ? target.trim() : resolvedSelfUid ?? 'me';
      setDossierTarget(effective);
      setDossierLoading(true);
      setDossierError(null);
      try {
        const loaded = await fetchPlayerDossier(effective);
        setDossier(loaded);

        void fetch(`/api/profile/dossier/${encodeURIComponent(effective)}`, {
          method: 'GET',
          credentials: 'same-origin',
          headers: { Accept: 'application/json' },
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((raw: Record<string, unknown> | null) => {
            const d = raw?.dossier ?? raw?.profile ?? raw;
            if (d) mergeRawShipItems([d]);
          })
          .catch(() => {
            // Non-fatal fallback
          });
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : isEn
              ? "Could not find this Pirate's Battle Dossier."
              : 'Không tìm thấy Hồ Sơ Chiến Tích của Hải Tặc này.';
        setDossierError(msg);
      } finally {
        setDossierLoading(false);
      }
    },
    [isEn, mergeRawShipItems, resolvedSelfUid]
  );

  const openPlayerDossier = useCallback(
    (target: string | null) => {
      setFavPickerOpen(false);
      setActiveView('DOSSIER');
      void loadDossierData(target);
    },
    [loadDossierData]
  );

  // Sync with controlled `open`, `initialMode`, `initialTargetUidOrName` props
  const prevControlledOpenRef = useRef(false);
  useEffect(() => {
    if (open && !prevControlledOpenRef.current) {
      void loadFriendsHubData();
      if (initialTargetUidOrName && initialTargetUidOrName.trim()) {
        setActiveView('DOSSIER');
        void loadDossierData(initialTargetUidOrName.trim());
      } else if (initialMode === 'MY_PROFILE') {
        setActiveView('DOSSIER');
        void loadDossierData(resolvedSelfUid ?? 'me');
      } else {
        setActiveView('FRIENDS');
      }
    } else if (open && initialTargetUidOrName && initialTargetUidOrName.trim()) {
      setActiveView('DOSSIER');
      void loadDossierData(initialTargetUidOrName.trim());
    }
    prevControlledOpenRef.current = open;
  }, [open, initialMode, initialTargetUidOrName, resolvedSelfUid, loadFriendsHubData, loadDossierData]);

  // Listen to global custom events `gld:open-friends-hub` & `gld:inspect-player-profile`
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const onOpenHub = (ev: Event) => {
      const custom = ev as CustomEvent<{ tab?: string; query?: string } | undefined>;
      const detail = custom.detail;
      setEventTriggeredOpen(true);
      setFavPickerOpen(false);
      setActiveView('FRIENDS');
      if (detail?.tab === 'SUGGESTED') {
        setFriendsSubTab('SUGGESTED');
      } else if (detail?.tab === 'FRIENDS') {
        setFriendsSubTab('MY_FRIENDS');
      }
      if (typeof detail?.query === 'string') {
        setSearchQuery(detail.query);
      }
      void loadFriendsHubData();
    };

    const onInspectProfile = (ev: Event) => {
      const custom = ev as CustomEvent<
        { target?: string; uid?: string; username?: string } | undefined
      >;
      const rawTarget =
        custom.detail?.target ?? custom.detail?.uid ?? custom.detail?.username ?? 'me';
      setEventTriggeredOpen(true);
      setFavPickerOpen(false);
      setActiveView('DOSSIER');
      void loadFriendsHubData();
      void loadDossierData(rawTarget);
    };

    window.addEventListener(OPEN_FRIENDS_HUB_EVENT, onOpenHub);
    window.addEventListener(INSPECT_PLAYER_PROFILE_EVENT, onInspectProfile);
    return () => {
      window.removeEventListener(OPEN_FRIENDS_HUB_EVENT, onOpenHub);
      window.removeEventListener(INSPECT_PLAYER_PROFILE_EVENT, onInspectProfile);
    };
  }, [loadFriendsHubData, loadDossierData]);

  // Escape key handler
  useEffect(() => {
    if (!isEffectiveOpen || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (favPickerOpen) {
          setFavPickerOpen(false);
        } else {
          handleCloseAll();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isEffectiveOpen, favPickerOpen, handleCloseAll]);

  // Execute live search (used by both 250ms debounce and manual `[Tìm Kiếm]` button)
  const executeSearch = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed) {
        searchSeqRef.current += 1;
        setSearchResults([]);
        setHasSearchedOnce(false);
        setSearchLoading(false);
        return;
      }
      const seq = ++searchSeqRef.current;
      setSearchLoading(true);
      try {
        const res = await searchPirates(trimmed);
        if (seq !== searchSeqRef.current) return;
        setSearchResults(res);
        setHasSearchedOnce(true);

        void fetch(`/api/friends/search?q=${encodeURIComponent(trimmed)}`, {
          method: 'GET',
          credentials: 'same-origin',
          headers: { Accept: 'application/json' },
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((raw: Record<string, unknown> | null) => {
            const list = Array.isArray(raw?.results) ? raw.results : [];
            mergeRawShipItems(list);
          })
          .catch(() => {
            // Non-fatal fallback
          });
      } catch (err) {
        if (seq !== searchSeqRef.current) return;
        setSearchResults([]);
        setHasSearchedOnce(true);
        showToast(
          'error',
          err instanceof Error
            ? err.message
            : isEn
              ? 'Unable to search pirates right now.'
              : 'Không thể tìm kiếm Hải Tặc lúc này.'
        );
      } finally {
        if (seq === searchSeqRef.current) {
          setSearchLoading(false);
        }
      }
    },
    [isEn, mergeRawShipItems, showToast]
  );

  // Debounced search (`250ms`)
  useEffect(() => {
    if (!isEffectiveOpen) return;
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      searchSeqRef.current += 1;
      setSearchResults([]);
      setHasSearchedOnce(false);
      setSearchLoading(false);
      return;
    }
    const timer = window.setTimeout(() => {
      void executeSearch(trimmed);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchQuery, isEffectiveOpen, executeSearch]);

  const handleCopyToken = useCallback(
    async (key: string, value: string, label: string) => {
      const ok = await copyTextSafe(value);
      if (ok) {
        setCopiedKey(key);
        showToast('success', isEn ? `Copied ${label}: ${value}` : `Đã sao chép ${label}: ${value}`);
        window.setTimeout(() => {
          setCopiedKey((prev) => (prev === key ? null : prev));
        }, 2000);
      } else {
        showToast(
          'error',
          isEn
            ? 'Browser blocked automatic clipboard copy.'
            : 'Trình duyệt không cho phép sao chép tự động.'
        );
      }
    },
    [isEn, showToast]
  );

  const handleAddFriend = useCallback(
    async (target: string, displayHint?: string) => {
      const clean = target.trim();
      if (!clean) return;
      setBusyUid(clean);
      try {
        const res = await addFriendByTarget(clean);
        const becameFriend = res.friendshipStatus === 'FRIEND';
        const nextStatus = becameFriend ? 'FRIEND' : 'PENDING_OUTGOING';
        const nameLabel = res.added?.username ?? displayHint ?? clean;
        showToast(
          'success',
          becameFriend
            ? isEn
              ? `You and ${nameLabel} are now Friends!`
              : res.messageVi || `Đã trở thành bạn bè với ${nameLabel}!`
            : isEn
              ? `Sent friend request to ${nameLabel}. Waiting for acceptance!`
              : res.messageVi || `Đã gửi lời mời kết bạn tới ${nameLabel}! Đang chờ đối phương chấp nhận.`
        );

        await loadFriendsHubData();
        setSearchResults((prev) =>
          prev.map((c) =>
            c.uid === clean ||
            c.shortId.toUpperCase() === clean.toUpperCase() ||
            c.username.toLowerCase() === clean.toLowerCase() ||
            (res.added && c.uid === res.added.uid)
              ? { ...c, isFriend: becameFriend, friendshipStatus: nextStatus }
              : c
          )
        );
        setDossier((prev) => {
          if (!prev) return prev;
          if (
            prev.uid === clean ||
            prev.shortId.toUpperCase() === clean.toUpperCase() ||
            (res.added && prev.uid === res.added.uid)
          ) {
            return {
              ...prev,
              isFriend: becameFriend,
              friendshipStatus: nextStatus,
              friendsCount: becameFriend ? prev.friendsCount + (prev.isFriend ? 0 : 1) : prev.friendsCount,
            };
          }
          return prev;
        });
      } catch (err) {
        showToast(
          'error',
          err instanceof Error
            ? err.message
            : isEn
              ? 'Unable to send friend request right now.'
              : 'Không thể gửi lời mời kết bạn lúc này.'
        );
      } finally {
        setBusyUid(null);
      }
    },
    [isEn, loadFriendsHubData, showToast]
  );

  const handleRespondFriendRequest = useCallback(
    async (targetUid: string, username: string, accept: boolean) => {
      const clean = targetUid.trim();
      if (!clean) return;
      setBusyUid(clean);
      try {
        const res = await respondFriendRequest(clean, accept);
        const nextStatus = accept ? 'FRIEND' : 'NONE';
        showToast(
          'success',
          accept
            ? isEn
              ? `Accepted friend request from ${username}!`
              : res.messageVi || `Đã đồng ý kết bạn với ${username}!`
            : isEn
              ? `Declined or canceled friend request with ${username}.`
              : res.messageVi || `Đã từ chối / hủy lời mời kết bạn với ${username}.`
        );
        await loadFriendsHubData();
        setSearchResults((prev) =>
          prev.map((c) =>
            c.uid === clean ? { ...c, isFriend: accept, friendshipStatus: nextStatus } : c
          )
        );
        setDossier((prev) =>
          prev && prev.uid === clean
            ? {
                ...prev,
                isFriend: accept,
                friendshipStatus: nextStatus,
                friendsCount: accept ? prev.friendsCount + (prev.isFriend ? 0 : 1) : prev.friendsCount,
              }
            : prev
        );
      } catch (err) {
        showToast(
          'error',
          err instanceof Error
            ? err.message
            : isEn
              ? 'Could not update friend request.'
              : 'Không thể phản hồi lời mời kết bạn lúc này.'
        );
      } finally {
        setBusyUid(null);
      }
    },
    [isEn, loadFriendsHubData, showToast]
  );

  const handleRemoveFriend = useCallback(
    async (targetUid: string, username: string) => {
      if (confirmRemoveUid !== targetUid) {
        setConfirmRemoveUid(targetUid);
        window.setTimeout(() => {
          setConfirmRemoveUid((prev) => (prev === targetUid ? null : prev));
        }, 3500);
        return;
      }

      setConfirmRemoveUid(null);
      setBusyUid(targetUid);
      try {
        await removeFriendByUid(targetUid);
        showToast(
          'success',
          isEn ? `Removed ${username} from friends.` : `Đã hủy kết bạn với ${username}.`
        );
        setFriends((prev) => prev.filter((f) => f.uid !== targetUid));
        setIncomingRequests((prev) => prev.filter((r) => r.uid !== targetUid));
        setSearchResults((prev) =>
          prev.map((c) =>
            c.uid === targetUid ? { ...c, isFriend: false, friendshipStatus: 'NONE' } : c
          )
        );
        setDossier((prev) =>
          prev && prev.uid === targetUid
            ? {
                ...prev,
                isFriend: false,
                friendshipStatus: 'NONE',
                friendsCount: Math.max(0, prev.friendsCount - 1),
              }
            : prev
        );
        void loadFriendsHubData();
      } catch (err) {
        showToast(
          'error',
          err instanceof Error
            ? err.message
            : isEn
              ? 'Unable to remove friend.'
              : 'Không thể hủy kết bạn.'
        );
      } finally {
        setBusyUid(null);
      }
    },
    [confirmRemoveUid, isEn, loadFriendsHubData, showToast]
  );

  const handleInviteFriendToRoom = useCallback(
    async (targetUid: string, username: string) => {
      const activeRoom =
        activePrivateRoomCode || liveOpsClient.getRealtimeState().privateRoom?.roomCode || null;

      if (activeRoom) {
        if (onInviteToRoom) {
          onInviteToRoom(targetUid, username);
        } else if (typeof window !== 'undefined') {
          const inviteUrl = `${window.location.origin}/?room=${encodeURIComponent(activeRoom)}`;
          await copyTextSafe(inviteUrl);
        }
        showToast(
          'success',
          isEn
            ? `Sent Room #${activeRoom} invite to ${username}!`
            : `Đã gửi lời mời Phòng #${activeRoom} tới ${username}!`
        );
        return;
      }

      if (onCreateRoomAndInvite) {
        onCreateRoomAndInvite(targetUid, username);
        showToast(
          'success',
          isEn
            ? `Opened Private Room & invited ${username}!`
            : `Đã mở Phòng Đấu Riêng & gửi lời mời tới ${username}!`
        );
        return;
      }

      if (onInviteToRoom) {
        onInviteToRoom(targetUid, username);
        showToast(
          'success',
          isEn ? `Sent duel invite to ${username}!` : `Đã gửi lời mời khiêu chiến tới ${username}!`
        );
        return;
      }

      liveOpsClient.createPrivateRoom('RANKED_1V1');
      showToast(
        'success',
        isEn
          ? `Creating Private Room to invite ${username}!`
          : `Đang khởi tạo Phòng Đấu Riêng để mời ${username}!`
      );
    },
    [activePrivateRoomCode, isEn, onCreateRoomAndInvite, onInviteToRoom, showToast]
  );

  const isViewingSelfDossier = useMemo(() => {
    if (!dossier) return false;
    if (dossier.friendshipStatus === 'SELF') return true;
    if (resolvedSelfUid && dossier.uid === resolvedSelfUid) return true;
    if (myCard.uid && dossier.uid === myCard.uid) return true;
    return false;
  }, [dossier, resolvedSelfUid, myCard.uid]);

  const openFavoriteHeroesPicker = useCallback(() => {
    if (!dossier) return;
    const seed =
      dossier.favoriteFighterIds.length > 0
        ? dossier.favoriteFighterIds.slice(0, 3)
        : dossier.signatureHeroes.map((h) => h.fighterId).slice(0, 3);
    setFavDraftIds(seed);
    setFavSearchText('');
    setFavFilterOwnedOnly(false);
    setFavPickerOpen(true);
  }, [dossier]);

  const toggleDraftFavoriteHero = useCallback((fighterId: FighterId) => {
    setFavDraftIds((prev) => {
      if (prev.includes(fighterId)) {
        return prev.filter((id) => id !== fighterId);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), fighterId];
      }
      return [...prev, fighterId];
    });
  }, []);

  const handleSaveFavoriteHeroes = useCallback(async () => {
    if (favDraftIds.length === 0) {
      showToast(
        'error',
        isEn
          ? 'Please select at least 1 Favorite Hero to showcase!'
          : 'Vui lòng chọn ít nhất 1 Tướng Yêu Thích để trưng bày!'
      );
      return;
    }
    setFavSaving(true);
    try {
      const updated = await updateFavoriteHeroes(favDraftIds);
      setDossier(updated);
      setFavPickerOpen(false);
      showToast(
        'success',
        isEn
          ? 'Updated 3 Favorite Showcase Heroes on your Dossier!'
          : 'Đã cập nhật 3 Tướng Yêu Thích trưng bày trên Hồ Sơ!'
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : isEn
            ? 'Unable to save Favorite Heroes right now.'
            : 'Không thể lưu Tướng Yêu Thích lúc này.'
      );
    } finally {
      setFavSaving(false);
    }
  }, [favDraftIds, isEn, showToast]);

  const sortedFriends = useMemo(() => sortFriendsOnlineFirst(friends), [friends]);
  const onlineFriendsCount = useMemo(
    () => sortedFriends.filter((f) => f.isOnline).length,
    [sortedFriends]
  );

  const filteredPickerFighters = useMemo(() => {
    const ownedSet = new Set<FighterId>(
      dossier?.ownedFighters?.length
        ? dossier.ownedFighters
        : localProfile?.ownedFighters ?? ['luffy']
    );
    const q = favSearchText.trim().toLowerCase();
    return ALL_FIGHTER_IDS.filter((id) => {
      if (favFilterOwnedOnly && !ownedSet.has(id)) return false;
      if (!q) return true;
      const entry = FIGHTER_CATALOG[id];
      const locName = getLocalizedFighterName(id, lang).toLowerCase();
      const locEpithet = getLocalizedFighterEpithet(id, lang).toLowerCase();
      return (
        entry.commercialName.toLowerCase().includes(q) ||
        locName.includes(q) ||
        entry.epithet.toLowerCase().includes(q) ||
        locEpithet.includes(q) ||
        entry.tier.toLowerCase().includes(q) ||
        id.toLowerCase().includes(q)
      );
    });
  }, [dossier?.ownedFighters, localProfile?.ownedFighters, favFilterOwnedOnly, favSearchText, lang]);

  if (!isEffectiveOpen) return null;

  const myTierMeta = getBountyTierMeta(myCard.rankTier);
  const myTierStyle = getCanonBountyTierStyle(myTierMeta.id as string);
  const myPirateKingUnlocked =
    (myTierMeta.id as string) === 'PIRATE_KING' || myCard.bountyElo > 6_000_000_000;
  const myPirateKingPct = Math.max(
    0,
    Math.min(100, (myCard.bountyElo / 6_000_000_000) * 100)
  );
  const myFlagship = resolveCaptainFlagship(myCard as FriendSummaryCard & OptionalShipFields, true);
  const myProgression = resolveCaptainProgression(
    myCard as FriendSummaryCard & OptionalShipFields,
    true
  );
  const myRank = resolveCaptainRank(myCard, true);
  const myCollectionStats = resolveCaptainCollectionStats(
    myCard as FriendSummaryCard & OptionalShipFields,
    true,
    myProgression
  );
  const myShowcaseFighterId = localProfile?.showcaseFighterId ?? myCard.showcaseFighterId;

  const renderPirateRowCard = (
    card: FriendSummaryCard,
    context: 'SEARCH' | 'FRIEND_LIST' | 'SUGGESTED' | 'INCOMING' | 'OUTGOING'
  ) => {
    const tierMeta = getBountyTierMeta(card.rankTier);
    const isSelf =
      card.friendshipStatus === 'SELF' ||
      (Boolean(resolvedSelfUid) && card.uid === resolvedSelfUid) ||
      card.uid === myCard.uid;
    const isAlreadyFriend = card.isFriend || card.friendshipStatus === 'FRIEND';
    const isIncomingReq = context === 'INCOMING' || card.friendshipStatus === 'PENDING_INCOMING';
    const isOutgoingReq = context === 'OUTGOING' || card.friendshipStatus === 'PENDING_OUTGOING';
    const equippedPet = card.equippedPetId ? getPetById(card.equippedPetId) : undefined;
    const flagship = resolveCaptainFlagship(card as FriendSummaryCard & OptionalShipFields, isSelf);
    const cardProgression = resolveCaptainProgression(
      card as FriendSummaryCard & OptionalShipFields,
      isSelf
    );
    const cardRank = resolveCaptainRank(card, isSelf);
    const isBusy = busyUid === card.uid;
    const isConfirmingRemove = confirmRemoveUid === card.uid;

    return (
      <div
        key={`${context}_${card.uid}`}
        className="group relative flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-2xl border border-amber-400/25 bg-[#091124]/96 p-3 sm:px-4 hover:border-amber-400/60 shadow-[0_8px_22px_rgba(0,0,0,0.52),inset_0_1px_0_rgba(253,224,71,0.1)] transition-all min-w-0"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] opacity-75"
          style={{
            background: `linear-gradient(90deg, transparent, ${cardRank.rank.accentHex}, transparent)`,
          }}
        />

        {/* Left: Portrait + Identity + Telemetry + Per-Player Rank Emblem */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 min-w-0 flex-1">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => openPlayerDossier(card.uid)}
              title={
                isEn
                  ? `View ${card.username}'s Battle Dossier`
                  : `Xem Hồ Sơ Chiến Tích của ${card.username}`
              }
              className="relative shrink-0 group-hover:scale-[1.03] transition-transform cursor-pointer"
            >
              <VipAvatarFrame
                fighterId={card.showcaseFighterId}
                customAvatarUrl={card.customAvatarUrl}
                avatarFrameId={card.avatarFrameId}
                vipLevel={card.vipLevel}
                vipActive={card.isVip}
                shape="rounded"
                sizeClass="w-14 h-14"
              />
              <span
                className={`absolute bottom-0.5 right-0.5 z-20 w-3 h-3 rounded-full border-2 border-slate-950 ${
                  card.isOnline ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-slate-400'
                }`}
              />
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => openPlayerDossier(card.uid)}
                  className="font-display font-black text-sm sm:text-base text-amber-100 hover:text-amber-300 truncate max-w-[180px] sm:max-w-[230px] cursor-pointer text-left"
                >
                  {card.username}
                </button>

                <span className="px-1.5 py-0.5 rounded bg-[#0c162c] border border-slate-600/70 font-mono-num text-[11px] font-bold text-amber-300 shrink-0">
                  {card.shortId}
                </span>

                <span
                  className="px-1.5 py-0.5 rounded border font-mono-num text-[10px] font-black shrink-0"
                  style={{
                    borderColor: `${cardProgression.levelState.accentHex}75`,
                    backgroundColor: `${cardProgression.levelState.accentHex}1f`,
                    color: cardProgression.levelState.accentHex,
                  }}
                >
                  LV.{cardProgression.levelState.level}/{MAX_ACCOUNT_LEVEL}
                </span>

                {(card.vipLevel > 0 || card.isVip) && (
                  <span
                    className="px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider border shrink-0"
                    style={{
                      borderColor: `${getVipTierMeta(Math.max(1, card.vipLevel)).badgeHex}88`,
                      backgroundColor: `${getVipTierMeta(Math.max(1, card.vipLevel)).badgeHex}24`,
                      color: getVipTierMeta(Math.max(1, card.vipLevel)).badgeHex,
                    }}
                  >
                    VIP {Math.max(1, card.vipLevel)}
                  </span>
                )}

                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${
                    card.isOnline
                      ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
                      : 'bg-slate-800/80 border-slate-600/50 text-slate-300'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      card.isOnline ? 'bg-emerald-400' : 'bg-slate-400'
                    }`}
                  />
                  <span className="truncate max-w-[130px]">
                    {getLocalizedServerNotice(
                      card.isOnline ? card.statusLabelVi || 'Đang Online' : 'Ngoại Tuyến',
                      lang
                    )}
                  </span>
                </span>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-300">
                <span
                  className={`inline-flex items-center gap-1 font-bold ${
                    getCanonBountyTierStyle(tierMeta.id as string).textClass
                  }`}
                >
                  <Crown className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? tierMeta.titleEn : tierMeta.titleVi}</span>
                </span>

                <span className="text-slate-600">·</span>

                <span className="font-mono-num font-black text-amber-300">
                  {formatBountyCompact(card.bountyElo, lang)}
                </span>

                <span className="text-slate-600">·</span>

                <span className="font-mono-num text-emerald-200/95 font-semibold">
                  {isEn
                    ? `WR ${card.winRatePct}% (${card.matchesPlayed} matches)`
                    : `Thắng ${card.winRatePct}% (${card.matchesPlayed} trận)`}
                </span>

                {/* Equipped Flagship Badge (`SHIPS_CATALOG`) */}
                <span
                  data-testid={`friend-card-flagship-${card.uid}`}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#070c18] border text-[11px] font-bold"
                  style={{
                    borderColor: `${flagship.shipEntry.accentHex}66`,
                    color: '#fef08a',
                  }}
                  title={
                    isEn
                      ? `Active Flagship: ${getLocalizedShipName(flagship.shipEntry.id, flagship.shipEntry.name, lang)} (Tier ${flagship.shipEntry.tier}) · Lv.${flagship.shipLevel}`
                      : `Kỳ hạm xuất chiến: ${flagship.shipEntry.name} (Hạng ${flagship.shipEntry.tier}) · Lv.${flagship.shipLevel}`
                  }
                >
                  <span className="relative w-5 h-4 rounded-sm overflow-hidden flex items-center justify-center shrink-0">
                    <NavalShipHelmIcon className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                    <img
                      src={resolveShipArtworkPath(
                        flagship.shipEntry as ShipCatalogEntry & { imagePath?: string }
                      )}
                      alt={getLocalizedShipName(flagship.shipEntry.id, flagship.shipEntry.name, lang)}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  </span>
                  <span className="truncate max-w-[120px]">
                    {getLocalizedShipName(flagship.shipEntry.id, flagship.shipEntry.name, lang)}
                  </span>
                  <span className="font-mono-num text-[10px] text-cyan-200 shrink-0">
                    Lv.{flagship.shipLevel}
                  </span>
                </span>

                {equippedPet && (
                  <span className="hidden xl:inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-indigo-950/70 border border-indigo-400/30 text-[11px] text-indigo-200">
                    <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
                    <span className="truncate max-w-[100px]">
                      {getLocalizedPetName(equippedPet.id, equippedPet.nameVi, lang)}
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Rank: emblem, its name and the stars */}
          {cardRank.rp !== null && (
            <button
              type="button"
              data-testid="friend-card-rank"
              onClick={() => openPlayerDossier(card.uid)}
              className="flex items-center gap-2.5 rounded-xl border bg-[#070b16]/96 px-3 py-1.5 shrink-0 hover:brightness-110 transition-all cursor-pointer text-left self-start sm:self-center"
              style={{
                borderColor: `${cardRank.rank.accentHex}72`,
                boxShadow: 'inset 0 1px 0 rgba(253,224,71,0.12), 0 6px 16px rgba(0,0,0,0.45)',
              }}
              title={
                isEn
                  ? `Rank of ${card.username}: ${getRankName(cardRank.rank, lang)} · ${getRankStarsText(cardRank.rank)}`
                  : `Hạng của ${card.username}: ${getRankName(cardRank.rank, lang)} · ${getRankStarsText(cardRank.rank)}`
              }
            >
              <RankEmblem
                rp={cardRank.rp}
                topPlace={cardRank.topPlace}
                size="sm"
                isEn={isEn}
                interactive={false}
                animated
              />
              <div className="min-w-[104px]">
                <RankName rp={cardRank.rp} topPlace={cardRank.topPlace} isEn={isEn} px={14} align="left" />
                {cardRank.topPlace === null && (
                  <div className="mt-0.5">
                    <RankStars rank={cardRank.rank} px={12} />
                  </div>
                )}
              </div>
            </button>
          )}
        </div>

        {/* Right: Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 max-w-full shrink-0">
          <button
            type="button"
            onClick={() => openPlayerDossier(card.uid)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-500/50 hover:border-amber-300/60 text-xs font-bold text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>
              {context === 'FRIEND_LIST'
                ? isEn
                  ? 'Dossier'
                  : 'Hồ Sơ'
                : isEn
                  ? 'View Dossier'
                  : 'Xem Hồ Sơ'}
            </span>
          </button>

          {isSelf ? (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-xs font-bold text-amber-200 whitespace-nowrap">
              <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300 shrink-0" />
              <span>{isEn ? 'You' : 'Tôi'}</span>
            </span>
          ) : context === 'FRIEND_LIST' ? (
            <>
              <button
                type="button"
                onClick={() => void handleInviteFriendToRoom(card.uid, card.username)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 border border-sky-300/50 text-xs font-black text-white shadow-[0_4px_12px_rgba(14,165,233,0.28)] transition-all cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                <span>{isEn ? 'Invite to Room' : 'Mời Đấu Phòng'}</span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleRemoveFriend(card.uid, card.username)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                  isConfirmingRemove
                    ? 'bg-rose-600 border-rose-300 text-white animate-pulse'
                    : 'bg-rose-950/55 hover:bg-rose-900/75 border-rose-500/40 text-rose-200'
                }`}
              >
                <UserMinus className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isConfirmingRemove
                    ? isEn
                      ? 'Confirm?'
                      : 'Xác nhận hủy?'
                    : isEn
                      ? 'Unfriend'
                      : 'Hủy Bạn'}
                </span>
              </button>
            </>
          ) : isAlreadyFriend ? (
            <>
              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/45 text-xs font-bold text-emerald-200 whitespace-nowrap">
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'Friends' : 'Bạn Bè'}</span>
              </span>
              <button
                type="button"
                onClick={() => void handleInviteFriendToRoom(card.uid, card.username)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 border border-sky-300/50 text-xs font-black text-white transition-all cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                <span>{isEn ? 'Invite' : 'Mời Phòng'}</span>
              </button>
            </>
          ) : isIncomingReq ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleRespondFriendRequest(card.uid, card.username, true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 border border-emerald-300 text-xs font-black text-slate-950 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'Accept' : 'Đồng Ý'}</span>
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleRespondFriendRequest(card.uid, card.username, false)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-950/75 hover:bg-rose-900 border border-rose-500/50 text-xs font-bold text-rose-200 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'Decline' : 'Từ Chối'}</span>
              </button>
            </div>
          ) : isOutgoingReq ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/45 text-xs font-bold text-amber-200 whitespace-nowrap">
                <span>⏳ {isEn ? 'Pending' : 'Đang Chờ Chấp Nhận'}</span>
              </span>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleRespondFriendRequest(card.uid, card.username, false)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-800/90 hover:bg-rose-950/75 border border-slate-600/60 hover:border-rose-400/50 text-xs font-bold text-slate-300 hover:text-rose-200 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'Cancel' : 'Hủy Lời Mời'}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleAddFriend(card.uid, card.username)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 border border-amber-200 text-xs font-black text-slate-950 shadow-[0_4px_14px_rgba(251,191,36,0.3)] transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Send Request' : 'Gửi Kết Bạn'}</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderSignatureHeroCard = (hero: SignatureHeroEntry, slotIdx: number) => {
    const slotLabels = isEn
      ? (['Point #1', 'Vanguard #2', 'Anchor #3'] as const)
      : (['Chủ Lực #1', 'Tiên Phong #2', 'Tuyệt Kỹ #3'] as const);
    const tierClass = TIER_BADGE_STYLES[hero.tier] ?? TIER_BADGE_STYLES.A;
    const mastery = getHeroMasteryState(hero.masteryPoints);

    return (
      <div
        key={`${hero.fighterId}_${slotIdx}`}
        className="relative overflow-hidden rounded-2xl border border-amber-400/35 bg-[#091020]/96 p-3.5 shadow-[0_10px_24px_rgba(0,0,0,0.58),inset_0_1px_0_rgba(253,224,71,0.12)] min-w-0"
        style={{
          backgroundImage: `radial-gradient(circle at 92% 8%, ${hero.accentColor}26 0%, transparent 55%)`,
        }}
      >
        <div className="relative flex items-start gap-3 min-w-0">
          <div
            className="relative w-20 h-20 rounded-xl overflow-hidden border-2 shrink-0 shadow-[0_6px_18px_rgba(0,0,0,0.7)]"
            style={{ borderColor: hero.accentColor }}
          >
            <CharacterPortrait id={hero.fighterId} className="w-full h-full" />
            <span
              className={`absolute top-1 left-1 px-1.5 py-0.5 rounded text-[10px] font-black border leading-none ${tierClass}`}
            >
              {hero.tier}
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-300/90">
                {slotLabels[slotIdx] ?? (isEn ? `Hero #${slotIdx + 1}` : `Tướng #${slotIdx + 1}`)}
              </span>
              {hero.isPinnedFavorite && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-300">
                  <Star className="w-3 h-3 fill-amber-300 text-amber-300" />
                  <span>{isEn ? 'Favorite' : 'Yêu Thích'}</span>
                </span>
              )}
            </div>

            <div className="mt-0.5 font-display font-black text-base text-white truncate">
              {getLocalizedFighterName(hero.fighterId, lang)}
            </div>
            <div className="text-[11px] text-slate-300/90 truncate">
              {getLocalizedFighterEpithet(hero.fighterId, lang)}
            </div>

            {/* Mastery earned by playing; the bought level follows in small */}
            <div className="mt-1.5 flex min-w-0 items-center gap-2">
              <MasteryBadge points={hero.masteryPoints} px={48} isEn={isEn} className="shrink-0" />
              <div className="min-w-0 leading-tight">
                <div className="truncate text-xs font-black" style={{ color: mastery.accentHex }}>
                  {getMasteryName(mastery, isEn ? 'en' : 'vi')}
                </div>
                <div className="truncate text-[11px] text-slate-300">
                  {isEn ? 'Mastery' : 'Thông thạo'} {hero.masteryPoints.toLocaleString('en-US')}
                  {hero.masteryLevel > 0 && ` · ${isEn ? 'Refined' : 'Tinh luyện'} +${hero.masteryLevel}`}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-3 pt-2.5 border-t border-slate-700/65 flex items-center justify-between gap-2 text-xs font-mono-num">
          <span className="text-slate-200 font-semibold truncate">
            {isEn ? (
              <>
                Matches: <strong className="text-amber-300">{hero.matchesPlayed}</strong> · WR:{' '}
                <strong className="text-emerald-300">{hero.winRatePct}%</strong>
              </>
            ) : (
              <>
                Số trận cầm: <strong className="text-amber-300">{hero.matchesPlayed}</strong> · Tỷ
                lệ thắng: <strong className="text-emerald-300">{hero.winRatePct}%</strong>
              </>
            )}
          </span>
          <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-[11px] font-bold text-emerald-200 shrink-0">
            {isEn ? `${hero.wins} Wins` : `${hero.wins} Thắng`}
          </span>
        </div>
      </div>
    );
  };

  const renderMatchHistoryRow = (match: ProfileMatchHistoryItem) => {
    const myHeroName = getLocalizedFighterName(match.playerFighterId, lang);
    const oppHeroName = getLocalizedFighterName(match.opponentFighterId, lang);
    const durationText = formatDurationCompact(match.durationSec, isEn);
    const bountySign = match.bountyDelta >= 0 ? '+' : '';
    const localizedPlayedAt = isEn
      ? ensurePureEnglish(
          match.playedAtLabelVi
            .replace(/Vừa xong/gi, 'Just now')
            .replace(/phút trước/gi, 'm ago')
            .replace(/giờ trước/gi, 'h ago')
            .replace(/ngày trước/gi, 'd ago')
            .replace(/tuần trước/gi, 'w ago')
        )
      : match.playedAtLabelVi;

    return (
      <div
        key={match.matchId}
        className={`relative flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-2xl border p-3 sm:px-4 transition-colors min-w-0 ${
          match.didWin
            ? 'border-emerald-400/40 bg-gradient-to-r from-emerald-950/45 via-[#0f1f33]/95 to-[#0b1526]/95'
            : 'border-rose-400/30 bg-gradient-to-r from-rose-950/35 via-[#131a2c]/95 to-[#0b1220]/95'
        }`}
      >
        {/* Left: WIN/LOSS Crest + MVP + Mode + Hero VS Opponent */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 min-w-0 flex-1">
          <div className="flex flex-col items-start sm:items-center gap-1 shrink-0 min-w-[84px]">
            <div className="flex items-center gap-1.5">
              <span
                className={`px-2.5 py-1 rounded-lg font-display font-black text-xs tracking-wider border shadow-sm ${
                  match.didWin
                    ? 'bg-gradient-to-r from-emerald-500 to-amber-400 text-slate-950 border-amber-200'
                    : 'bg-rose-950/90 text-rose-200 border-rose-400/50'
                }`}
              >
                {match.didWin ? (isEn ? 'WIN' : 'THẮNG') : isEn ? 'LOSS' : 'BẠI'}
              </span>

              {match.isMvp && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-400/25 border border-amber-300/75 text-[11px] font-black text-amber-200 shadow-[0_0_10px_rgba(251,191,36,0.35)]">
                  <Crown className="w-3 h-3 text-amber-300 shrink-0" />
                  <span>MVP</span>
                </span>
              )}
            </div>

            <span className="text-[11px] font-bold text-sky-200/90 truncate max-w-[130px]">
              {isEn ? getLocalizedModeLabel(match.mode, lang) : match.modeLabelVi}
            </span>
          </div>

          {/* Matchup Portraits: Player Hero VS Opponent Hero */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-11 h-11 rounded-xl overflow-hidden border-2 border-amber-300/70 shrink-0 shadow-md">
                <CharacterPortrait id={match.playerFighterId} className="w-full h-full" />
              </div>
              <div className="min-w-0 hidden sm:block">
                <div className="text-xs font-black text-amber-100 truncate max-w-[110px]">
                  {myHeroName}
                </div>
                <div className="text-[10px] font-bold text-slate-400">
                  {isEn ? 'Fighter' : 'Chiến Tướng'}
                </div>
              </div>
            </div>

            <span className="px-2 py-0.5 rounded-md bg-slate-800/90 border border-amber-400/35 font-impact font-black text-xs text-amber-300 shrink-0">
              VS
            </span>

            <div className="flex items-center gap-2 min-w-0 flex-1">
              <div className="w-11 h-11 rounded-xl overflow-hidden border-2 border-rose-400/60 shrink-0 shadow-md">
                <CharacterPortrait id={match.opponentFighterId} className="w-full h-full" />
              </div>
              <div className="min-w-0 flex-1">
                {match.opponentUid ? (
                  <button
                    type="button"
                    onClick={() => openPlayerDossier(match.opponentUid)}
                    className="text-xs font-bold text-slate-100 hover:text-amber-300 underline decoration-dotted underline-offset-2 truncate block max-w-full cursor-pointer text-left"
                  >
                    {match.opponentName}
                  </button>
                ) : (
                  <div className="text-xs font-bold text-slate-200 truncate">
                    {match.opponentName}
                  </div>
                )}
                <div className="text-[10px] text-slate-400 truncate">
                  {oppHeroName}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Damage · Max Combo · Bounty Delta · Time */}
        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2 sm:gap-3 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-800/80 text-xs font-mono-num max-w-full shrink-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900/85 border border-slate-700/70 text-slate-200">
              <Swords className="w-3.5 h-3.5 text-rose-300 shrink-0" />
              <strong className="text-white">{match.damageDealt.toLocaleString('en-US')}</strong>{' '}
              <span>{isEn ? 'DMG' : 'ST'}</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900/85 border border-slate-700/70 text-amber-200">
              <Zap className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <strong>{match.maxCombo}</strong> <span>Hit</span>
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`px-2.5 py-1 rounded-lg border font-bold ${
                match.bountyDelta > 0
                  ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
                  : match.bountyDelta < 0
                    ? 'bg-rose-500/15 border-rose-400/45 text-rose-200'
                    : 'bg-slate-800/80 border-slate-600/50 text-slate-300'
              }`}
            >
              {bountySign}
              {match.bountyDelta.toLocaleString('en-US')} ฿
            </span>

            <span className="text-[11px] text-slate-400 whitespace-nowrap">
              {durationText ? `${durationText} · ` : ''}
              {localizedPlayedAt}
            </span>
          </div>
        </div>
      </div>
    );
  };

  const renderDossierBody = () => {
    if (dossierLoading && !dossier) {
      return (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-center">
          <RefreshCw className="w-9 h-9 text-amber-300 animate-spin" />
          <div className="font-display font-bold text-base text-amber-100">
            {isEn
              ? 'Loading Pirate Battle Dossier...'
              : 'Đang tra cứu Hồ Sơ Chiến Tích Hải Tặc...'}
          </div>
        </div>
      );
    }

    if (dossierError && !dossier) {
      return (
        <div className="rounded-2xl border border-rose-400/45 bg-rose-950/35 p-6 text-center space-y-3">
          <div className="font-display font-black text-lg text-rose-200">{dossierError}</div>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setActiveView('FRIENDS')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Back to Friends List' : 'Quay Lại Danh Sách Bạn Bè'}</span>
            </button>
            <button
              type="button"
              onClick={() => void loadDossierData(dossierTarget)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-xs font-black text-slate-950 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{isEn ? 'Retry' : 'Thử Lại'}</span>
            </button>
          </div>
        </div>
      );
    }

    if (!dossier) return null;

    const showcaseFighterId =
      isViewingSelfDossier && localProfile?.showcaseFighterId
        ? localProfile.showcaseFighterId
        : dossier.showcaseFighterId;
    const showcaseCatalog =
      FIGHTER_CATALOG[showcaseFighterId] ?? FIGHTER_CATALOG.luffy;
    const showcaseBackdropSrc = getCharacterPortraitSrc(showcaseFighterId);
    const bountyMeta = getBountyTierMeta(dossier.rankTier);
    const bountyTierStyle = getCanonBountyTierStyle(bountyMeta.id as string);
    const bountyTierProg = getBountyTierProgress(dossier.bountyElo);
    const dossierPirateKingUnlocked =
      (bountyMeta.id as string) === 'PIRATE_KING' || dossier.bountyElo > 6_000_000_000;
    const dossierPirateKingPct = Math.max(
      0,
      Math.min(100, (dossier.bountyElo / 6_000_000_000) * 100)
    );
    const vipMeta = getVipTierMeta(Math.max(1, dossier.vipLevel));
    const equippedPet = dossier.equippedPetId ? getPetById(dossier.equippedPetId) : undefined;
    const dossierFlagship = resolveCaptainFlagship(
      dossier as PlayerProfileDossier & OptionalShipFields,
      isViewingSelfDossier
    );
    const dossierProgression = resolveCaptainProgression(
      dossier as PlayerProfileDossier & OptionalShipFields,
      isViewingSelfDossier
    );
    const dossierRank = resolveCaptainRank(dossier, isViewingSelfDossier);
    const dossierCollection = resolveCaptainCollectionStats(
      {
        ...(dossier as PlayerProfileDossier & OptionalShipFields),
        ownedFightersCount: dossier.ownedFightersCount,
      },
      isViewingSelfDossier,
      dossierProgression
    );
    const effectiveOwnedFightersCount = Math.max(
      dossier.ownedFightersCount,
      dossierCollection.ownedFightersCount
    );
    const effectiveIslandsClearedCount = dossierCollection.clearedIslandsCount;

    return (
      <div className="space-y-5 min-w-0">
        {/* Top Navigation Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setActiveView('FRIENDS')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0c1428] hover:bg-slate-800 border border-amber-400/40 text-xs font-bold text-amber-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>{isEn ? 'Back to Friends List' : 'Quay Lại Danh Sách Bạn Bè'}</span>
          </button>

          <div className="flex items-center gap-2 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#070b16]/96 border border-amber-400/30 font-semibold">
              {isViewingSelfDossier ? (
                <>
                  <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>{isEn ? 'Your Official Dossier' : 'Hồ Sơ Chính Chủ Của Bạn'}</span>
                </>
              ) : dossier.isFriend ? (
                <>
                  <Users className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  <span>{isEn ? 'Fleet Ally Dossier' : 'Hồ Sơ Đồng Đội Hạm Đội'}</span>
                </>
              ) : (
                <>
                  <Anchor className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                  <span>{isEn ? 'Grand Line Pirate Dossier' : 'Hồ Sơ Hải Tặc Đại Hải Trình'}</span>
                </>
              )}
            </span>
            <button
              type="button"
              disabled={dossierLoading}
              onClick={() => void loadDossierData(dossier.uid)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0c1428] hover:bg-slate-800 border border-slate-600/70 text-slate-200 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${dossierLoading ? 'animate-spin' : ''}`} />
              <span>{isEn ? 'Refresh' : 'Làm mới'}</span>
            </button>
          </div>
        </div>

        {/* AAA Grand Line Prestige Dossier Hero Showcase Banner */}
        <div
          className="relative overflow-hidden rounded-3xl border-2 bg-[#060b17] p-4 sm:p-6 shadow-[0_22px_54px_rgba(0,0,0,0.84),inset_0_1px_0_rgba(253,224,71,0.18)] min-w-0"
          style={{ borderColor: `${dossierRank.rank.accentHex}88` }}
        >
          {/* Rank-Colored Top Crown Metallic Border */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1 z-20"
            style={{
              background: `linear-gradient(90deg, transparent 0%, ${dossierRank.rank.accentHex} 20%, #fde047 50%, ${dossierRank.rank.secondaryHex} 80%, transparent 100%)`,
            }}
          />

          {/* Full-Bleed Atmospheric Signature Fighter Portrait Backdrop (Right Masked) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-[68%] sm:w-[56%] overflow-hidden"
          >
            <img
              src={showcaseBackdropSrc}
              alt=""
              loading="lazy"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              className="w-full h-full object-cover object-[50%_14%] opacity-40 scale-105"
            />
          </div>

          {/* Dark Navy-Gold Studio Vignette + Ambient Rank Spotlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: resolveProfileBannerTheme(
                isViewingSelfDossier
                  ? (localProfile?.profileBannerTheme ?? dossier.profileBannerTheme)
                  : dossier.profileBannerTheme,
                dossier.vipLevel,
                dossier.isVip
              ).gradientCss,
              opacity: 0.92,
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(circle at 82% 38%, ${dossierRank.rank.accentHex}26 0%, transparent 56%), linear-gradient(180deg, rgba(6,11,23,0.12) 0%, transparent 45%, rgba(6,11,23,0.92) 100%)`,
            }}
          />

          {/* Content Grid: Left Captain Identity & Controls | Right Prestige Rank Crest Vault */}
          <div className="relative z-10 flex flex-col xl:flex-row xl:items-stretch justify-between gap-5 min-w-0">
            {/* LEFT SIDE: Framed Avatar + Seals + Username + Signature Title + UID + Controls */}
            <div className="flex flex-col sm:flex-row items-start gap-4 sm:gap-5 min-w-0 flex-1">
              {/* Luxury Sparkling VIP Avatar Pedestal */}
              <div className="flex flex-col items-center gap-2 shrink-0">
                <div className="relative group">
                  <VipAvatarFrame
                    fighterId={showcaseFighterId}
                    customAvatarUrl={
                      isViewingSelfDossier
                        ? (localProfile?.customAvatarUrl ?? dossier.customAvatarUrl)
                        : dossier.customAvatarUrl
                    }
                    avatarFrameId={
                      isViewingSelfDossier
                        ? (localProfile?.avatarFrameId ?? dossier.avatarFrameId)
                        : dossier.avatarFrameId
                    }
                    vipLevel={dossier.vipLevel}
                    vipActive={dossier.isVip}
                    shape="rounded"
                    sizeClass="w-28 h-28 sm:w-32 sm:h-32"
                  />
                  <span
                    className={`absolute top-2 left-2 z-20 px-1.5 py-0.5 rounded text-[10px] font-black border leading-none ${
                      TIER_BADGE_STYLES[showcaseCatalog.tier]
                    }`}
                  >
                    {showcaseCatalog.tier}
                  </span>
                  <span
                    className={`absolute top-2 right-2 z-20 w-3 h-3 rounded-full border-2 border-slate-950 ${
                      dossier.isOnline
                        ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                        : 'bg-slate-400'
                    }`}
                  />
                  {isViewingSelfDossier && (
                    <button
                      type="button"
                      data-testid="dossier-change-avatar-overlay-btn"
                      onClick={() => setAvatarPickerOpen(true)}
                      title={isEn ? 'Customize Avatar & VIP Frame' : 'Đổi Ảnh & Viền VIP'}
                      className="absolute inset-x-1 bottom-1 z-20 rounded-b-xl flex items-center justify-center gap-1 bg-[#070b16]/92 hover:bg-amber-400 text-amber-200 hover:text-slate-950 py-1.5 text-[10px] font-black transition-colors cursor-pointer"
                    >
                      <Camera className="w-3 h-3 shrink-0" />
                      <span>{isEn ? 'Photo & VIP Rim' : 'Ảnh & Viền VIP'}</span>
                    </button>
                  )}
                </div>

                {/* LV. X / 100 Pill Under Avatar */}
                {isViewingSelfDossier ? (
                  <button
                    type="button"
                    data-testid="dossier-account-level-btn"
                    onClick={() => {
                      handleCloseAll();
                      dispatchOpenAccountProgression('LEVELS');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-mono-num font-black border shadow-md hover:brightness-125 transition-all cursor-pointer whitespace-nowrap"
                    style={{
                      borderColor: `${dossierProgression.levelState.accentHex}99`,
                      backgroundColor: '#070b16',
                      color: dossierProgression.levelState.accentHex,
                    }}
                  >
                    <Sparkles className="w-3 h-3 shrink-0" />
                    <span>
                      LV. {dossierProgression.levelState.level} / {MAX_ACCOUNT_LEVEL}
                    </span>
                  </button>
                ) : (
                  <span
                    data-testid="dossier-account-level-badge"
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-mono-num font-black border shadow-md whitespace-nowrap"
                    style={{
                      borderColor: `${dossierProgression.levelState.accentHex}99`,
                      backgroundColor: '#070b16',
                      color: dossierProgression.levelState.accentHex,
                    }}
                  >
                    <Sparkles className="w-3 h-3 shrink-0" />
                    <span>
                      LV. {dossierProgression.levelState.level} / {MAX_ACCOUNT_LEVEL}
                    </span>
                  </span>
                )}
              </div>

              {/* Captain Identity, Seals, Signature Title, UID & Action Bar */}
              <div className="w-full min-w-0 flex-1 space-y-2.5">
                {/* Top Status & Prestige Seals */}
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${
                      dossier.isOnline
                        ? 'bg-emerald-500/20 border-emerald-400/55 text-emerald-200'
                        : 'bg-[#0c1428] border-slate-600/60 text-slate-300'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        dossier.isOnline ? 'bg-emerald-400' : 'bg-slate-400'
                      }`}
                    />
                    <span>
                      {getLocalizedServerNotice(
                        dossier.isOnline ? dossier.statusLabelVi || 'Đang Online' : 'Ngoại Tuyến',
                        lang
                      )}
                    </span>
                  </span>

                  <span
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black border shrink-0"
                    style={{
                      borderColor: `${vipMeta.badgeHex}90`,
                      backgroundColor: `${vipMeta.badgeHex}20`,
                      color: vipMeta.badgeHex,
                    }}
                  >
                    <Crown className="w-3 h-3 shrink-0" />
                    <span>
                      {dossier.vipLevel > 0 || dossier.isVip
                        ? `VIP ${Math.max(1, dossier.vipLevel)}`
                        : 'VIP 0'}
                    </span>
                  </span>

                  <span
                    data-testid="dossier-islands-cleared-badge"
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono-num font-bold border border-sky-400/45 bg-sky-500/15 text-sky-200 shrink-0"
                  >
                    <Anchor className="w-3 h-3 text-sky-300 shrink-0" />
                    <span>
                      {effectiveIslandsClearedCount}/8 {isEn ? 'Islands' : 'Đảo Đã Phá'}
                    </span>
                  </span>
                </div>

                {/* Captain Username + Signature Title */}
                <div className="space-y-1 min-w-0">
                  <h3 className="font-display font-black text-2xl sm:text-3xl text-amber-50 tracking-wide truncate drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
                    {dossier.username}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {dossierRank.rp !== null && (
                      <span
                        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border bg-[#0c1428]/95 font-bold"
                        style={{
                          borderColor: `${dossierRank.rank.accentHex}66`,
                          color: dossierRank.rank.secondaryHex,
                        }}
                      >
                        <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span className="truncate">{getLocalizedRankTier(dossierRank.rank.tierId, isEn).rewardTitle}</span>
                      </span>
                    )}
                    <span className="text-slate-300 font-semibold truncate">
                      {isEn ? 'Main:' : 'Chủ Lực:'}{' '}
                      <strong className="text-amber-200">
                        {getLocalizedFighterName(showcaseFighterId, lang)}
                      </strong>
                    </span>
                  </div>
                </div>

                {/* Copy UID Chip + Invite Code + Equipped Flagship Pill */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyToken(
                        'dossier_id',
                        dossier.shortId,
                        isEn ? 'Pirate ID' : 'ID Hải Tặc'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#070b16]/96 hover:bg-[#0c1428] border border-amber-400/45 font-mono-num font-bold text-amber-200 transition-colors cursor-pointer"
                  >
                    <span>UID: {dossier.shortId}</span>
                    {copiedKey === 'dossier_id' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-amber-300/80" />
                    )}
                  </button>

                  {dossier.referralCode && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyToken(
                          'dossier_ref',
                          dossier.referralCode,
                          isEn ? 'Invite Code' : 'Mã Mời'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#070b16]/96 hover:bg-[#0c1428] border border-sky-400/40 font-mono-num font-bold text-sky-200 transition-colors cursor-pointer"
                    >
                      <span>
                        {isEn ? 'Invite:' : 'Mã Mời:'} {dossier.referralCode}
                      </span>
                      {copiedKey === 'dossier_ref' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-sky-300/80" />
                      )}
                    </button>
                  )}

                  <span
                    data-testid="dossier-equipped-flagship-pill"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#070b16]/96 border font-bold text-amber-100"
                    style={{ borderColor: `${dossierFlagship.shipEntry.accentHex}75` }}
                  >
                    <span className="relative w-6 h-4 rounded-sm overflow-hidden flex items-center justify-center shrink-0">
                      <NavalShipHelmIcon className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <img
                        src={resolveShipArtworkPath(
                          dossierFlagship.shipEntry as ShipCatalogEntry & { imagePath?: string }
                        )}
                        alt={getLocalizedShipName(
                          dossierFlagship.shipEntry.id,
                          dossierFlagship.shipEntry.name,
                          lang
                        )}
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    </span>
                    <span>
                      {isEn ? 'Flagship:' : 'Kỳ Hạm:'}{' '}
                      {getLocalizedShipName(
                        dossierFlagship.shipEntry.id,
                        dossierFlagship.shipEntry.name,
                        lang
                      )}{' '}
                      ({dossierFlagship.shipEntry.tier})
                    </span>
                    <span className="font-mono-num text-cyan-300">
                      Lv.{dossierFlagship.shipLevel}
                    </span>
                  </span>
                </div>

                {/* Action Controls Row */}
                <div className="pt-1 flex flex-wrap items-center gap-2">
                  {isViewingSelfDossier ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setAvatarPickerOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0c1428] hover:bg-amber-400 border border-amber-400/55 text-xs font-black text-amber-200 hover:text-slate-950 transition-all cursor-pointer whitespace-nowrap"
                      >
                        <Camera className="w-3.5 h-3.5 shrink-0" />
                        <span>{isEn ? 'Change Avatar' : 'Đổi Avatar'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={openFavoriteHeroesPicker}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 border border-amber-200 text-xs font-black text-slate-950 shadow-[0_6px_18px_rgba(251,191,36,0.3)] transition-all cursor-pointer whitespace-nowrap"
                      >
                        <Pencil className="w-3.5 h-3.5 shrink-0" />
                        <span>{isEn ? 'Pick 3 Showcase Heroes' : 'Chọn 3 Tướng Yêu Thích'}</span>
                      </button>

                      {isSignedInAccount && (
                        <button
                          type="button"
                          data-testid="dossier-logout-btn"
                          disabled={logoutBusy}
                          onClick={() => void handleLogoutAccount()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-400/50 bg-rose-500/15 hover:bg-rose-500 text-xs font-bold text-rose-200 hover:text-white transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                          <LogOut className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {logoutBusy ? '...' : isEn ? 'Log Out' : 'Đăng Xuất'}
                          </span>
                        </button>
                      )}
                    </>
                  ) : dossier.isFriend || dossier.friendshipStatus === 'FRIEND' ? (
                    <>
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/55 text-xs font-black text-emerald-200 whitespace-nowrap">
                        <UserCheck className="w-4 h-4 shrink-0" />
                        <span>{isEn ? 'Friends' : 'Đã Kết Bạn'}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleInviteFriendToRoom(dossier.uid, dossier.username)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 border border-sky-300/60 text-xs font-black text-white shadow-md transition-all cursor-pointer whitespace-nowrap"
                      >
                        <Zap className="w-4 h-4 text-amber-200 shrink-0" />
                        <span>{isEn ? 'Challenge / Invite' : 'Mời Đấu Phòng'}</span>
                      </button>
                    </>
                  ) : dossier.friendshipStatus === 'PENDING_INCOMING' ? (
                    <>
                      <button
                        type="button"
                        disabled={busyUid === dossier.uid}
                        onClick={() => void handleRespondFriendRequest(dossier.uid, dossier.username, true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 border border-emerald-300 text-xs font-black text-slate-950 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <UserCheck className="w-4 h-4 shrink-0" />
                        <span>{isEn ? 'Accept Request' : 'Đồng Ý Kết Bạn'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyUid === dossier.uid}
                        onClick={() => void handleRespondFriendRequest(dossier.uid, dossier.username, false)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-950/75 hover:bg-rose-900 border border-rose-500/50 text-xs font-bold text-rose-200 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <X className="w-4 h-4 shrink-0" />
                        <span>{isEn ? 'Decline' : 'Từ Chối'}</span>
                      </button>
                    </>
                  ) : dossier.friendshipStatus === 'PENDING_OUTGOING' ? (
                    <>
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-400/50 text-xs font-black text-amber-200 whitespace-nowrap">
                        <span>⏳ {isEn ? 'Request Sent (Waiting)' : 'Đã Gửi Lời Mời (Chờ Chấp Nhận)'}</span>
                      </span>
                      <button
                        type="button"
                        disabled={busyUid === dossier.uid}
                        onClick={() => void handleRespondFriendRequest(dossier.uid, dossier.username, false)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-rose-950/75 border border-slate-600/60 hover:border-rose-400/50 text-xs font-bold text-slate-300 hover:text-rose-200 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <X className="w-4 h-4 shrink-0" />
                        <span>{isEn ? 'Cancel Request' : 'Hủy Lời Mời'}</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={busyUid === dossier.uid}
                        onClick={() => void handleAddFriend(dossier.uid, dossier.username)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 border border-amber-200 text-xs font-black text-slate-950 shadow-[0_6px_18px_rgba(251,191,36,0.32)] transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <UserPlus className="w-4 h-4 shrink-0" />
                        <span>{isEn ? 'Send Request' : 'Gửi Kết Bạn'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleInviteFriendToRoom(dossier.uid, dossier.username)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 border border-sky-300/60 text-xs font-black text-white shadow-md transition-all cursor-pointer whitespace-nowrap"
                      >
                        <Zap className="w-4 h-4 text-amber-200 shrink-0" />
                        <span>{isEn ? 'Challenge' : 'Khiêu Chiến'}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* RIGHT / CENTER SPOTLIGHT: Dedicated Prestige Rank Crest Showcase Box */}
            <div
              className="relative w-full xl:w-[445px] shrink-0 rounded-2xl border bg-[#070b16]/96 p-4 shadow-[0_14px_34px_rgba(0,0,0,0.78),inset_0_1px_0_rgba(253,224,71,0.18)] flex flex-col justify-between gap-3"
              style={{
                borderColor: `${dossierRank.rank.accentHex}85`,
                backgroundImage: `radial-gradient(circle at 18% 42%, ${dossierRank.rank.accentHex}24 0%, transparent 58%)`,
              }}
            >
              {dossierRank.rp === null ? (
                <p className="text-sm text-slate-300">
                  {isEn ? 'No ranked matches known yet.' : 'Chưa có dữ liệu đấu hạng.'}
                </p>
              ) : (
                <div className="flex items-center gap-3.5 min-w-0" data-testid="dossier-rank" data-look={dossierRank.rank.look}>
                  <div className="shrink-0">
                    <RankEmblem
                      rp={dossierRank.rp}
                      topPlace={dossierRank.topPlace}
                      size="lg"
                      isEn={isEn}
                      animated
                      interactive
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-[11px] font-bold text-amber-300/90">
                        {isEn ? 'Best ranked queue' : 'Hạng cao nhất'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#0c1428] border border-amber-400/35 font-mono-num text-[11px] font-black text-amber-200">
                        {isEn ? 'Total' : 'Tổng'} {dossierRank.rank.totalStars}★
                      </span>
                    </div>

                    <RankName rp={dossierRank.rp} topPlace={dossierRank.topPlace} isEn={isEn} px={24} sub="title" align="left" />

                    <div>
                      <RankStars rank={dossierRank.rank} px={17} />
                    </div>

                    {/* Shards on the way to the next star */}
                    <div className="pt-0.5 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num font-bold">
                        <span className="text-slate-300 truncate">
                          {isEn
                            ? `Shards ${dossierRank.rank.starShards}/${dossierRank.rank.shardsPerStar} to the next star`
                            : `Ấn ${dossierRank.rank.starShards}/${dossierRank.rank.shardsPerStar} tới sao kế tiếp`}
                        </span>
                        <span className="text-amber-300 shrink-0">
                          {isEn ? 'Bravery' : 'Bản lĩnh'} {dossierRank.rank.braveryRp}/{dossierRank.rank.braveryRpMax}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900 border border-slate-800">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.max(3, ((dossierRank.rank.starShards * 100 + dossierRank.rank.braveryRp) / (dossierRank.rank.shardsPerStar * 100)) * 100)}%`,
                            background: `linear-gradient(90deg, ${dossierRank.rank.accentHex}, ${dossierRank.rank.secondaryHex}, #fde047)`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Bottom Strip of Rank Showcase Box: Grand Line Wanted Tier Seal + >3B Yonko & >6B Pirate King Gate Badge */}
              <div className="pt-2.5 border-t border-slate-800/90 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-bold ${bountyTierStyle.pillClass}`}
                >
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? bountyMeta.titleEn : bountyMeta.titleVi}</span>
                </span>

                {dossierPirateKingUnlocked ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/25 border border-amber-300/75 font-black text-amber-200">
                    <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>
                      {isEn ? '👑 > 6B ฿ → PIRATE KING' : '👑 > 6 Tỷ ฿ → Vua Hải Tặc'}
                    </span>
                  </span>
                ) : dossierProgression.yonkoUnlocked ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-400/65 font-black text-rose-200">
                    <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>
                      {isEn
                        ? `> 3B ฿ Yonko · > 6B ฿ → Pirate King (${dossierPirateKingPct.toFixed(0)}%)`
                        : `> 3 Tỷ ฿ → Tứ Hoàng · > 6 Tỷ ฿ → Vua Hải Tặc (${dossierPirateKingPct.toFixed(0)}%)`}
                    </span>
                  </span>
                ) : dossierRank.gate.yonkoBountyGateBlocked ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-500/20 border border-orange-400/60 font-bold text-orange-200">
                    <Flame className="w-3.5 h-3.5 text-orange-300 shrink-0" />
                    <span>
                      {isEn
                        ? `Need +${formatBountyCompact(dossierRank.gate.yonkoBountyNeeded, lang)} (> 3B ฿ → Yonko)`
                        : `Cần +${formatBountyCompact(dossierRank.gate.yonkoBountyNeeded, lang)} (> 3 Tỷ ฿ → Tứ Hoàng)`}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-950/60 border border-rose-400/40 font-mono-num font-bold text-rose-200">
                    <Crown className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                    <span>
                      {isEn
                        ? `> 3B ฿ → Yonko: ${dossierProgression.yonkoProgressPct.toFixed(1)}%`
                        : `> 3 Tỷ ฿ → Tứ Hoàng: ${dossierProgression.yonkoProgressPct.toFixed(1)}%`}
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Luxurious 3-Card Bento Grid: Combat Record | Bounty & Yonko >3B Roadmap | Pirate Level & Collection */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 min-w-0">
          {/* Card 1 — Chiến Tích Đấu Trường */}
          <div className="relative overflow-hidden rounded-2xl border border-amber-400/35 bg-[#080f20]/96 p-4 shadow-[0_12px_28px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(253,224,71,0.12)] flex flex-col justify-between gap-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-display font-black uppercase tracking-wider text-amber-200">
                <Swords className="w-4 h-4 text-amber-300 shrink-0" />
                <span>{isEn ? 'ARENA COMBAT RECORD' : 'CHIẾN TÍCH ĐẤU TRƯỜNG'}</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-500/20 border border-orange-400/50 text-[11px] font-mono-num font-black text-orange-200">
                <Flame className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                <span>
                  {isEn ? `Streak ${dossier.winStreak}` : `Chuỗi ${dossier.winStreak}`}
                </span>
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <WinRateRingGauge
                winRatePct={dossier.winRatePct}
                wins={dossier.wins}
                losses={dossier.losses}
                isEn={isEn}
              />

              <div className="rounded-xl border border-slate-700/80 bg-[#0c1428] px-3 py-2 text-right shrink-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300/90">
                  {isEn ? 'Total Matches' : 'Tổng Số Trận'}
                </div>
                <div className="font-mono-num font-black text-xl text-white leading-tight">
                  {dossier.matchesPlayed.toLocaleString('en-US')}
                </div>
                <div className="text-[10px] font-mono-num text-slate-400">
                  {isEn
                    ? `Peak Streak: ${dossier.bestWinStreak}`
                    : `Đỉnh Chuỗi: ${dossier.bestWinStreak}`}
                </div>
              </div>
            </div>

            {/* Rank in each of the four queues */}
            {dossierRank.queues && (
              <div className="pt-2.5 border-t border-slate-800/90 grid grid-cols-2 gap-1.5" data-testid="dossier-queues">
                {RANKED_QUEUE_DISPLAY.map(({ mode, labelVi, labelEn }) => {
                  const rk = getRankFromRp(dossierRank.queues?.[mode] ?? 0);
                  return (
                    <div
                      key={mode}
                      className="flex min-w-0 items-center gap-2 rounded-xl border border-slate-700/75 bg-[#0c1428] px-2 py-1.5"
                    >
                      <img src={rankBadgeSrc(rk.look)} alt="" className="h-9 w-9 shrink-0" />
                      <div className="min-w-0 leading-tight">
                        <div className="truncate text-[11px] font-bold text-slate-300">{isEn ? labelEn : labelVi}</div>
                        <div className="truncate text-xs font-black" style={{ color: rk.secondaryHex }}>
                          {getRankName(rk, lang)}
                        </div>
                        <div className="font-mono-num text-[11px] font-black text-amber-300">{getRankStarsText(rk)}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Card 2 — Bậc Đấu Hạng & Lộ Trình Tứ Hoàng (> 3 Tỷ ฿) */}
          <div className="relative overflow-hidden rounded-2xl border border-amber-400/35 bg-[#080f20]/96 p-4 shadow-[0_12px_28px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(253,224,71,0.12)] flex flex-col justify-between gap-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-display font-black uppercase tracking-wider text-amber-200">
                <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
                <span>
                  {isEn ? 'WANTED BOUNTY & YONKO ROAD' : 'TRUY NÃ & LỘ TRÌNH TỨ HOÀNG'}
                </span>
              </span>
              <span className="text-[10px] font-mono-num font-bold text-slate-400 shrink-0">
                {isEn ? 'Peak:' : 'Đỉnh:'} {formatBountyCompact(dossier.highestBounty, lang)}
              </span>
            </div>

            {/* Current Wanted Bounty Headline */}
            <div className="rounded-xl border border-amber-400/30 bg-[#0c1428] px-3 py-2.5 flex items-baseline justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-black uppercase tracking-widest text-amber-300/85">
                  WANTED BOUNTY
                </div>
                <div className="font-mono-num font-black text-lg sm:text-xl text-amber-300 truncate drop-shadow-[0_2px_8px_rgba(251,191,36,0.35)]">
                  ฿ {dossier.bountyElo.toLocaleString('en-US')}
                </div>
              </div>
              <span
                className={`px-2 py-0.5 rounded-md border font-mono-num text-xs font-black shrink-0 ${bountyTierStyle.pillClass}`}
              >
                {formatBountyCompact(dossier.bountyElo, lang)}
              </span>
            </div>

            {/* Progress Bars: Next Wanted Tier, > 3B ฿ Yonko & > 6B ฿ Pirate King */}
            <div className="space-y-1.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                  <span className="text-slate-300 truncate">
                    {bountyTierProg.nextTier
                      ? isEn
                        ? `Next Tier: ${bountyTierProg.nextTier.titleEn}`
                        : `Bậc kế: ${bountyTierProg.nextTier.titleVi}`
                      : isEn
                        ? 'Supreme Pirate King Tier Reached'
                        : 'Đã Đạt Đỉnh Cao Vua Hải Tặc'}
                  </span>
                  <span className="font-mono-num text-amber-200 shrink-0">
                    {bountyTierProg.nextTier
                      ? `-${formatBountyCompact(bountyTierProg.remainingBounty, lang)}`
                      : '100%'}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.max(4, bountyTierProg.progressPct)}%`,
                      background: `linear-gradient(90deg, ${bountyMeta.accentHex}, #fbbf24)`,
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[10px] font-black">
                  <span
                    className={
                      dossierProgression.yonkoUnlocked ? 'text-amber-300' : 'text-rose-300'
                    }
                  >
                    {dossierProgression.yonkoUnlocked
                      ? isEn
                        ? '👑 > 3B ฿ → YONKO UNLOCKED'
                        : '👑 > 3 Tỷ ฿ → Tứ Hoàng (Đạt)'
                      : isEn
                        ? '> 3B ฿ → Yonko'
                        : '> 3 Tỷ ฿ → Tứ Hoàng'}
                  </span>
                  <span className="font-mono-num text-amber-200 shrink-0">
                    {dossierProgression.yonkoProgressPct.toFixed(1)}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.max(3, dossierProgression.yonkoProgressPct)}%`,
                      background: dossierProgression.yonkoUnlocked
                        ? 'linear-gradient(90deg, #ef4444, #fbbf24)'
                        : 'linear-gradient(90deg, #38bdf8, #f97316, #ef4444)',
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[10px] font-black">
                  <span
                    className={
                      dossierPirateKingUnlocked ? 'text-amber-300' : 'text-amber-200/90'
                    }
                  >
                    {dossierPirateKingUnlocked
                      ? isEn
                        ? '👑 > 6B ฿ → PIRATE KING'
                        : '👑 > 6 Tỷ ฿ → Vua Hải Tặc (Đạt)'
                      : isEn
                        ? '> 6B ฿ → Pirate King'
                        : '> 6 Tỷ ฿ → Vua Hải Tặc'}
                  </span>
                  <span className="font-mono-num text-amber-200 shrink-0">
                    {dossierPirateKingPct.toFixed(1)}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.max(2, dossierPirateKingPct)}%`,
                      background: 'linear-gradient(90deg, #ef4444, #f59e0b, #fde047)',
                    }}
                  />
                </div>
              </div>
            </div>

            {isViewingSelfDossier && (
              <button
                type="button"
                onClick={() => {
                  handleCloseAll();
                  dispatchOpenAccountProgression('ISLANDS');
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400 border border-amber-400/55 text-xs font-black text-amber-200 hover:text-slate-950 transition-all cursor-pointer"
              >
                <Crown className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isEn
                    ? 'Open Level & >3B ฿ Bounty Roadmap'
                    : 'Mở Lộ Trình Cấp Độ & Truy Nã >3 Tỷ ฿'}
                </span>
              </button>
            )}
          </div>

          {/* Card 3 — Cấp Độ Hải Tặc (LV. X / 100) & Bộ Sưu Tập */}
          <div className="relative overflow-hidden rounded-2xl border border-amber-400/35 bg-[#080f20]/96 p-4 shadow-[0_12px_28px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(253,224,71,0.12)] flex flex-col justify-between gap-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-display font-black uppercase tracking-wider text-emerald-200">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                <span>
                  {isEn
                    ? `PIRATE LV.${dossierProgression.levelState.level} & COLLECTION`
                    : `CẤP ĐỘ LV.${dossierProgression.levelState.level} & SƯU TẬP`}
                </span>
              </span>
              <span className="font-mono-num text-[11px] font-bold text-cyan-300 shrink-0">
                {dossierProgression.levelState.isMaxLevel
                  ? 'MAX Lv.100'
                  : `${dossierProgression.levelState.currentLevelXp}/${dossierProgression.levelState.nextLevelXp} XP`}
              </span>
            </div>

            {/* Account XP Progress Bar */}
            <div className="rounded-xl border border-slate-700/80 bg-[#0c1428] px-3 py-2 space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                <span
                  style={{ color: dossierProgression.levelState.accentHex }}
                  className="truncate"
                >
                  {isEn
                    ? dossierProgression.levelState.titleEn
                    : dossierProgression.levelState.titleVi}
                </span>
                <span className="font-mono-num text-amber-200 shrink-0">
                  LV.{dossierProgression.levelState.level}/{MAX_ACCOUNT_LEVEL}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.max(4, dossierProgression.levelState.progressPct)}%`,
                    background: `linear-gradient(90deg, ${dossierProgression.levelState.accentHex}, #38bdf8, #fbbf24)`,
                  }}
                />
              </div>
            </div>

            {/* 4-Tile Collection Counters */}
            <div className="grid grid-cols-4 gap-1.5 text-center font-mono-num">
              <div className="rounded-xl border border-slate-700/75 bg-[#0c1428] px-1.5 py-1.5">
                <div className="text-xs font-black text-amber-300">
                  {effectiveOwnedFightersCount}/{dossier.totalFightersCount}
                </div>
                <div className="text-[9px] font-bold uppercase text-slate-400">
                  {isEn ? 'Heroes' : 'Tướng'}
                </div>
              </div>
              <div className="rounded-xl border border-slate-700/75 bg-[#0c1428] px-1.5 py-1.5">
                <div className="text-xs font-black text-fuchsia-300">
                  {dossierCollection.ownedSkinsCount}
                </div>
                <div className="text-[9px] font-bold uppercase text-slate-400">
                  {isEn ? 'Skins' : 'Skin'}
                </div>
              </div>
              <div className="rounded-xl border border-slate-700/75 bg-[#0c1428] px-1.5 py-1.5">
                <div className="text-xs font-black text-cyan-300">
                  {effectiveIslandsClearedCount}/8
                </div>
                <div className="text-[9px] font-bold uppercase text-slate-400">
                  {isEn ? 'Islands' : 'Đảo'}
                </div>
              </div>
              <div className="rounded-xl border border-slate-700/75 bg-[#0c1428] px-1.5 py-1.5">
                <div className="text-xs font-black text-emerald-300">
                  {dossierFlagship.ownedShipsCount}/{ALL_SHIP_IDS.length}
                </div>
                <div className="text-[9px] font-bold uppercase text-slate-400">
                  {isEn ? 'Ships' : 'Tàu'}
                </div>
              </div>
            </div>

            {/* Main Signature Fighter + Equipped Flagship Mini-Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#0c1428] border border-amber-400/30 min-w-0">
                <div className="w-9 h-9 rounded-lg overflow-hidden border border-amber-300/70 shrink-0">
                  <CharacterPortrait id={showcaseFighterId} className="w-full h-full" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold text-amber-300 uppercase">
                    {isEn ? 'Signature' : 'Tướng Tủ'} · {showcaseCatalog.tier}
                  </div>
                  <div className="text-[11px] font-black text-white truncate">
                    {getLocalizedFighterName(showcaseFighterId, lang)}
                  </div>
                </div>
              </div>

              <div
                data-testid="dossier-flagship-card"
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#0c1428] border min-w-0"
                style={{ borderColor: `${dossierFlagship.shipEntry.accentHex}66` }}
              >
                <span
                  className="relative w-10 h-8 rounded-lg border overflow-hidden flex items-center justify-center shrink-0"
                  style={{
                    borderColor: `${dossierFlagship.shipEntry.accentHex}88`,
                    backgroundColor: `${dossierFlagship.shipEntry.accentHex}22`,
                    color: dossierFlagship.shipEntry.accentHex,
                  }}
                >
                  <NavalShipHelmIcon className="w-4 h-4 opacity-80" />
                  <img
                    src={resolveShipArtworkPath(
                      dossierFlagship.shipEntry as ShipCatalogEntry & { imagePath?: string }
                    )}
                    alt={getLocalizedShipName(
                      dossierFlagship.shipEntry.id,
                      dossierFlagship.shipEntry.name,
                      lang
                    )}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-black text-white truncate">
                    {getLocalizedShipName(
                      dossierFlagship.shipEntry.id,
                      dossierFlagship.shipEntry.name,
                      lang
                    )}
                  </div>
                  <div className="text-[10px] font-mono-num text-cyan-300 truncate">
                    {dossierFlagship.shipEntry.tier} · Lv.{dossierFlagship.shipLevel}
                    {equippedPet ? ` · Pet Lv.${dossier.equippedPetLevel}` : ''}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Section A — Top 3 Signature Heroes */}
        <section className="space-y-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="inline-flex items-center gap-2 font-display font-black text-sm sm:text-base text-amber-200 tracking-wide">
              <Star className="w-4 h-4 fill-amber-300 text-amber-300 shrink-0" />
              <span>
                {isEn
                  ? 'FAVORITE & MOST MASTERED HEROES'
                  : 'TƯỚNG YÊU THÍCH & THÔNG THẠO NHẤT'}
              </span>
            </h4>

            {isViewingSelfDossier && (
              <button
                type="button"
                onClick={openFavoriteHeroesPicker}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/55 text-xs font-bold text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isEn ? 'Choose 3 Showcase Heroes' : 'Chọn 3 Tướng Yêu Thích Trưng Bày'}
                </span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 min-w-0">
            {dossier.signatureHeroes.map((hero, idx) => renderSignatureHeroCard(hero, idx))}
          </div>
        </section>

        {/* Section B — Recent Match History Ledger */}
        <section className="space-y-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="inline-flex items-center gap-2 font-display font-black text-sm sm:text-base text-amber-200 tracking-wide">
              <Swords className="w-4 h-4 text-amber-300 shrink-0" />
              <span>{isEn ? 'RECENT MATCH HISTORY' : 'LỊCH SỬ ĐẤU GẦN ĐÂY'}</span>
            </h4>
            <span className="text-xs font-mono-num text-slate-400">
              {isEn
                ? `Showing ${dossier.recentMatches.length}/20 recent matches`
                : `Hiển thị ${dossier.recentMatches.length}/20 trận gần nhất`}
            </span>
          </div>

          {dossier.recentMatches.length === 0 ? (
            <div className="rounded-2xl border border-slate-700/75 bg-[#0c1527]/90 p-8 text-center space-y-2">
              <Swords className="w-8 h-8 text-amber-300/70 mx-auto" />
              <div className="font-display font-bold text-sm text-slate-200">
                {isEn
                  ? 'No recent naval battles recorded yet.'
                  : 'Chưa có trận hải chiến nào được ghi nhận gần đây.'}
              </div>
              <div className="text-xs text-slate-400">
                {isEn
                  ? 'Join Ranked 1v1, 2v2 Treasure Rush, 5v5 Rift, or Grand Line AI to record your combat legacy!'
                  : 'Hãy tham gia Đấu Hạng 1v1, 2v2 Kho Báu, 5v5 Đấu Đội hoặc Đấu Hải Trình AI để lưu dấu ấn chiến tích!'}
              </div>
            </div>
          ) : (
            <div className="max-h-[400px] overflow-y-auto pr-1 space-y-2.5">
              {dossier.recentMatches.map((match) => renderMatchHistoryRow(match))}
            </div>
          )}
        </section>
      </div>
    );
  };

  return (
    <div
      className="sea-overlay sea-social fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/92 p-2 sm:p-4"
      onClick={handleCloseAll}
    >
      <div
        className="relative w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden rounded-3xl border-2 border-amber-400/55 bg-gradient-to-b from-[#0b1426] via-[#091120] to-[#060b16] text-slate-100 shadow-[0_24px_70px_rgba(0,0,0,0.88)] min-w-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 z-30 flex sm:flex-wrap items-center max-sm:items-start justify-between gap-2.5 px-4 sm:px-6 py-3.5 max-sm:py-2.5 bg-[#0a1326]/98 border-b border-amber-400/30">
          <div className="flex flex-wrap items-center gap-2 max-sm:gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => setActiveView('FRIENDS')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 max-sm:px-2.5 max-sm:py-1.5 rounded-xl text-xs sm:text-sm font-display font-black transition-all cursor-pointer whitespace-nowrap ${
                activeView === 'FRIENDS'
                  ? 'bg-amber-400 text-slate-950 shadow-[0_4px_16px_rgba(251,191,36,0.3)]'
                  : 'bg-slate-800/85 hover:bg-slate-800 text-slate-200 border border-slate-600/60'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>
                {isEn
                  ? 'PIRATE FRIENDS & CAPTAIN SEARCH'
                  : 'HẠM ĐỘI BẠN BÈ & TÌM KIẾM HẢI TẶC'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (dossier) {
                  setActiveView('DOSSIER');
                } else {
                  openPlayerDossier(resolvedSelfUid ?? myCard.uid ?? 'me');
                }
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 max-sm:px-2.5 max-sm:py-1.5 rounded-xl text-xs sm:text-sm font-display font-black transition-all cursor-pointer whitespace-nowrap ${
                activeView === 'DOSSIER'
                  ? 'bg-amber-400 text-slate-950 shadow-[0_4px_16px_rgba(251,191,36,0.3)]'
                  : 'bg-slate-800/85 hover:bg-slate-800 text-slate-200 border border-slate-600/60'
              }`}
            >
              <ScrollText className="w-4 h-4 shrink-0" />
              <span>
                {isEn ? 'PIRATE BATTLE DOSSIER' : 'HỒ SƠ CHIẾN TÍCH HẢI TẶC'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {toastNotice && (
              <div
                className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
                  toastNotice.kind === 'success'
                    ? 'bg-emerald-500/20 border-emerald-400/55 text-emerald-200'
                    : 'bg-rose-500/20 border-rose-400/55 text-rose-200'
                }`}
              >
                <span>{toastNotice.text}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleCloseAll}
              aria-label={isEn ? 'Close' : 'Đóng'}
              className="w-9 h-9 rounded-xl bg-slate-800/90 hover:bg-rose-600/90 border border-slate-600/70 hover:border-rose-300 flex items-center justify-center text-slate-200 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mobile Toast Banner */}
        {toastNotice && (
          <div className="shrink-0 md:hidden px-4 pt-3">
            <div
              className={`px-3 py-2 rounded-xl text-xs font-bold border ${
                toastNotice.kind === 'success'
                  ? 'bg-emerald-500/20 border-emerald-400/55 text-emerald-200'
                  : 'bg-rose-500/20 border-rose-400/55 text-rose-200'
              }`}
            >
              {toastNotice.text}
            </div>
          </div>
        )}

        {/* Main Content Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 min-w-0">
          {activeView === 'FRIENDS' ? (
            <div className="space-y-5 min-w-0">
              {/* 1. My Prestige Quick Identity & Live Rank Banner at Top */}
              <div
                className="relative overflow-hidden rounded-2xl border-2 bg-[#070b16] p-3.5 sm:p-4 flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-3.5 shadow-[0_14px_34px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(253,224,71,0.16)] min-w-0"
                style={{ borderColor: `${myRank.rank.accentHex}75` }}
              >
                {/* Rank-Colored Top Crown Hairline */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] z-20"
                  style={{
                    background: `linear-gradient(90deg, transparent, ${myRank.rank.accentHex}, #fde047, ${myRank.rank.secondaryHex}, transparent)`,
                  }}
                />
                {/* Subtle Signature Fighter Backdrop */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 w-[44%] overflow-hidden hidden sm:block"
                >
                  <img
                    src={getCharacterPortraitSrc(myShowcaseFighterId)}
                    alt=""
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    className="w-full h-full object-cover object-[50%_15%] opacity-25"
                  />
                </div>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: resolveProfileBannerTheme(
                      localProfile?.profileBannerTheme ?? myCard.profileBannerTheme,
                      myCard.vipLevel,
                      myCard.isVip
                    ).gradientCss,
                    opacity: 0.9,
                  }}
                />

                <div className="relative z-10 flex flex-col md:flex-row md:items-center gap-3.5 min-w-0 flex-1">
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                    <button
                      type="button"
                      data-testid="profile-avatar-edit-thumb-btn"
                      onClick={() => setAvatarPickerOpen(true)}
                      title={isEn ? 'Upload Photo & Sparkling VIP Border' : 'Tải Ảnh & Viền VIP Lấp Lánh'}
                      className="group relative shrink-0 cursor-pointer transition-transform hover:scale-[1.03]"
                    >
                      <VipAvatarFrame
                        fighterId={myShowcaseFighterId}
                        customAvatarUrl={localProfile?.customAvatarUrl ?? myCard.customAvatarUrl}
                        avatarFrameId={localProfile?.avatarFrameId ?? myCard.avatarFrameId}
                        vipLevel={myCard.vipLevel}
                        vipActive={myCard.isVip}
                        shape="rounded"
                        sizeClass="w-16 h-16 sm:w-18 sm:h-18"
                        showVipBadge={myCard.isVip || myCard.vipLevel > 0}
                      />
                      <span className="absolute inset-0 z-20 rounded-2xl bg-slate-950/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Camera className="w-5 h-5 text-amber-300" />
                      </span>
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="font-display font-black text-base sm:text-lg text-amber-50 truncate">
                          {myCard.username}
                        </span>
                        <button
                          type="button"
                          data-testid="my-profile-account-level-btn"
                          onClick={() => {
                            handleCloseAll();
                            dispatchOpenAccountProgression('LEVELS');
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono-num text-xs font-black hover:brightness-125 transition-all cursor-pointer"
                          style={{
                            borderColor: `${myProgression.levelState.accentHex}85`,
                            backgroundColor: `${myProgression.levelState.accentHex}24`,
                            color: myProgression.levelState.accentHex,
                          }}
                        >
                          <Sparkles className="w-3 h-3 shrink-0" />
                          <span>
                            LV.{myProgression.levelState.level}/{MAX_ACCOUNT_LEVEL}
                          </span>
                        </button>
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded-md border ${myTierStyle.pillClass}`}
                        >
                          {isEn ? myTierMeta.titleEn : myTierMeta.titleVi}
                        </span>
                        <span className="font-mono-num text-xs font-black text-amber-300">
                          {formatBountyCompact(myCard.bountyElo, lang)}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-400/35 font-mono-num text-[11px] font-bold text-sky-200">
                          <Anchor className="w-3 h-3 text-sky-300 shrink-0" />
                          <span>
                            {myCollectionStats.clearedIslandsCount}/8 {isEn ? 'Islands' : 'Đảo'}
                          </span>
                        </span>
                        <span
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#0c1428] border text-[11px] font-bold text-amber-100"
                          style={{ borderColor: `${myFlagship.shipEntry.accentHex}70` }}
                        >
                          <span className="relative w-5 h-4 rounded-sm overflow-hidden flex items-center justify-center shrink-0">
                            <NavalShipHelmIcon className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                            <img
                              src={resolveShipArtworkPath(
                                myFlagship.shipEntry as ShipCatalogEntry & { imagePath?: string }
                              )}
                              alt={getLocalizedShipName(
                                myFlagship.shipEntry.id,
                                myFlagship.shipEntry.name,
                                lang
                              )}
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                              className="absolute inset-0 w-full h-full object-cover"
                            />
                          </span>
                          <span>
                            {getLocalizedShipName(
                              myFlagship.shipEntry.id,
                              myFlagship.shipEntry.name,
                              lang
                            )}
                          </span>
                          <span className="font-mono-num text-cyan-300">
                            Lv.{myFlagship.shipLevel}
                          </span>
                        </span>
                      </div>

                      {/* Captain Bio Motto & VIP Profile Perks Pill */}
                      {(localProfile?.profileBio || myCard.profileBio || myCard.isVip || myCard.vipLevel > 0) && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                          {(localProfile?.profileBio || myCard.profileBio) && (
                            <span className="italic text-amber-100/90 truncate max-w-md">
                              “{localProfile?.profileBio || myCard.profileBio}”
                            </span>
                          )}
                          <span
                            className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-black"
                            style={{
                              borderColor: `${resolveAvatarFrameDefinition(localProfile?.avatarFrameId ?? myCard.avatarFrameId, myCard.vipLevel, myCard.isVip).accentHex}75`,
                              backgroundColor: `${resolveAvatarFrameDefinition(localProfile?.avatarFrameId ?? myCard.avatarFrameId, myCard.vipLevel, myCard.isVip).accentHex}1c`,
                              color: resolveAvatarFrameDefinition(localProfile?.avatarFrameId ?? myCard.avatarFrameId, myCard.vipLevel, myCard.isVip).secondaryHex,
                            }}
                          >
                            <Sparkles className="w-3 h-3 shrink-0" />
                            <span>
                              {isEn
                                ? resolveAvatarFrameDefinition(localProfile?.avatarFrameId ?? myCard.avatarFrameId, myCard.vipLevel, myCard.isVip).nameEn
                                : resolveAvatarFrameDefinition(localProfile?.avatarFrameId ?? myCard.avatarFrameId, myCard.vipLevel, myCard.isVip).nameVi}
                            </span>
                          </span>
                        </div>
                      )}

                      {/* Compact Account XP + > 3 Billion Beri Yonko Progress Strip */}
                      <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-2xl">
                        <div className="rounded-lg border border-slate-700/80 bg-[#0c1428]/95 px-2.5 py-1.5 space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                            <span
                              style={{ color: myProgression.levelState.accentHex }}
                              className="truncate"
                            >
                              {isEn
                                ? myProgression.levelState.titleEn
                                : myProgression.levelState.titleVi}
                            </span>
                            <span className="font-mono-num text-cyan-300 shrink-0">
                              {myProgression.levelState.isMaxLevel
                                ? 'MAX Lv.100'
                                : `${myProgression.levelState.currentLevelXp}/${myProgression.levelState.nextLevelXp} XP`}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.max(4, myProgression.levelState.progressPct)}%`,
                                background: `linear-gradient(90deg, ${myProgression.levelState.accentHex}, #fbbf24)`,
                              }}
                            />
                          </div>
                        </div>
                        <div className="rounded-lg border border-rose-500/35 bg-[#0c1428]/95 px-2.5 py-1.5 space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[10px] font-black">
                            <span
                              className={
                                myPirateKingUnlocked
                                  ? 'text-amber-300'
                                  : myProgression.yonkoUnlocked
                                    ? 'text-amber-200'
                                    : 'text-rose-300'
                              }
                            >
                              {myPirateKingUnlocked
                                ? isEn
                                  ? '👑 > 6B ฿ → PIRATE KING'
                                  : '👑 > 6 Tỷ ฿ → Vua Hải Tặc'
                                : myProgression.yonkoUnlocked
                                  ? isEn
                                    ? '> 3B ฿ ✓ · > 6B ฿ → Pirate King'
                                    : '> 3 Tỷ ฿ ✓ · > 6 Tỷ ฿ → Vua Hải Tặc'
                                  : isEn
                                    ? '> 3B ฿ → Yonko · > 6B ฿ → PK'
                                    : '> 3 Tỷ ฿ → Tứ Hoàng · > 6 Tỷ ฿ → VHT'}
                            </span>
                            <span className="font-mono-num text-amber-200 shrink-0">
                              {(myProgression.yonkoUnlocked
                                ? myPirateKingPct
                                : myProgression.yonkoProgressPct
                              ).toFixed(1)}
                              %
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.max(
                                  3,
                                  myProgression.yonkoUnlocked
                                    ? myPirateKingPct
                                    : myProgression.yonkoProgressPct
                                )}%`,
                                background: myPirateKingUnlocked
                                  ? 'linear-gradient(90deg, #f59e0b, #fde047)'
                                  : myProgression.yonkoUnlocked
                                    ? 'linear-gradient(90deg, #ef4444, #fbbf24)'
                                    : 'linear-gradient(90deg, #38bdf8, #f97316, #ef4444)',
                              }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyToken(
                              'my_short_id',
                              myCard.shortId,
                              isEn ? 'Pirate ID' : 'ID Hải Tặc'
                            )
                          }
                          title={
                            isEn
                              ? `Root UID: ${myCard.uid} — Click to copy ID ${myCard.shortId}`
                              : `UID gốc: ${myCard.uid} — Nhấn để sao chép ID ${myCard.shortId}`
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0c1428] hover:bg-slate-800 border border-amber-400/45 font-mono-num font-bold text-amber-200 transition-colors cursor-pointer"
                        >
                          <span>ID: {myCard.shortId}</span>
                          {copiedKey === 'my_short_id' ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-amber-300/80" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyToken(
                              'my_ref_code',
                              myCard.referralCode,
                              isEn ? 'Invite Code' : 'Mã Mời'
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0c1428] hover:bg-slate-800 border border-sky-400/45 font-mono-num font-bold text-sky-200 transition-colors cursor-pointer"
                        >
                          <span>
                            {isEn ? 'Invite:' : 'Mã Mời:'} {myCard.referralCode}
                          </span>
                          {copiedKey === 'my_ref_code' ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-sky-300/80" />
                          )}
                        </button>

                        <button
                          type="button"
                          data-testid="profile-change-avatar-btn"
                          onClick={() => setAvatarPickerOpen(true)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-400 border border-amber-400/55 font-bold text-amber-200 hover:text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Camera className="w-3.5 h-3.5 shrink-0" />
                          <span>{isEn ? 'Change Avatar' : 'Thay Ảnh Đại Diện'}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Own rank */}
                  {myRank.rp !== null && (
                    <button
                      type="button"
                      data-testid="my-card-rank"
                      onClick={() => openPlayerDossier(resolvedSelfUid ?? myCard.uid)}
                      className="flex items-center gap-3 rounded-2xl border bg-[#070b16]/96 px-3.5 py-2 shrink-0 hover:brightness-110 transition-all cursor-pointer text-left self-start md:self-center"
                      style={{
                        borderColor: `${myRank.rank.accentHex}75`,
                        boxShadow: 'inset 0 1px 0 rgba(253,224,71,0.14), 0 8px 20px rgba(0,0,0,0.55)',
                      }}
                    >
                      <RankEmblem
                        rp={myRank.rp}
                        topPlace={myRank.topPlace}
                        size="md"
                        isEn={isEn}
                        interactive={false}
                        animated
                      />
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-amber-300/90">
                          {isEn ? 'Your best rank' : 'Hạng cao nhất của bạn'}
                        </div>
                        <RankName rp={myRank.rp} topPlace={myRank.topPlace} isEn={isEn} px={18} align="left" />
                        {myRank.topPlace === null && (
                          <div className="mt-0.5">
                            <RankStars rank={myRank.rank} px={13} />
                          </div>
                        )}
                      </div>
                    </button>
                  )}
                </div>

                <div className="relative z-10 flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openPlayerDossier(resolvedSelfUid ?? myCard.uid)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 border border-amber-200 text-xs sm:text-sm font-black text-slate-950 shadow-[0_6px_18px_rgba(251,191,36,0.3)] transition-all cursor-pointer whitespace-nowrap"
                  >
                    <ScrollText className="w-4 h-4 shrink-0" />
                    <span>
                      {isEn ? 'View My Battle Dossier' : 'Xem Hồ Sơ Chiến Tích Của Tôi'}
                    </span>
                  </button>
                  {isSignedInAccount && (
                    <button
                      type="button"
                      data-testid="profile-logout-btn"
                      disabled={logoutBusy}
                      onClick={() => void handleLogoutAccount()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-rose-400/50 bg-rose-500/15 hover:bg-rose-500 text-xs sm:text-sm font-bold text-rose-200 hover:text-white transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <LogOut className="w-4 h-4 shrink-0" />
                      <span>{logoutBusy ? '...' : isEn ? 'Log Out' : 'Đăng Xuất'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* 2. Instant Multi-Key Search Bar */}
              <div className="rounded-2xl border border-slate-700/85 bg-[#0c1629]/95 p-3.5 sm:p-4 space-y-3 min-w-0">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void executeSearch(searchQuery);
                  }}
                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 min-w-0"
                >
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-4 h-4 text-amber-300/85 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        isEn
                          ? 'Search Pirates by ID (#A1B2C3D4 / UID), Captain Name, or Fleet Invite Code...'
                          : 'Tìm Hải Tặc theo ID (#A1B2C3D4 / UID), Tên Nhân Vật (Username), hoặc Mã Hạm Đội...'
                      }
                      className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-slate-950/90 border border-slate-600/80 focus:border-amber-400 focus:outline-none text-xs sm:text-sm text-white placeholder:text-slate-400 min-w-0"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label={isEn ? 'Clear search' : 'Xóa tìm kiếm'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="submit"
                      disabled={searchLoading || !searchQuery.trim()}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 disabled:opacity-50 text-xs sm:text-sm font-black text-slate-950 transition-all cursor-pointer whitespace-nowrap"
                    >
                      <Search className="w-4 h-4" />
                      <span>{isEn ? 'Search' : 'Tìm Kiếm'}</span>
                    </button>

                    {searchQuery.trim().length >= 2 && (
                      <button
                        type="button"
                        disabled={busyUid === searchQuery.trim()}
                        onClick={() => void handleAddFriend(searchQuery.trim())}
                        title={
                          isEn
                            ? 'Add friend directly by entered ID, Captain Name, or Invite Code'
                            : 'Thêm bạn trực tiếp bằng ID, Tên Nhân Vật hoặc Mã Mời vừa nhập'
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 border border-emerald-300/50 text-xs sm:text-sm font-black text-white transition-all cursor-pointer whitespace-nowrap"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>{isEn ? 'Quick Add' : 'Kết Bạn Nhanh'}</span>
                      </button>
                    )}
                  </div>
                </form>

                {/* Live Search Results */}
                {searchQuery.trim().length > 0 && (
                  <div className="pt-2 border-t border-slate-800 space-y-2.5 min-w-0">
                    <div className="flex items-center justify-between text-xs text-slate-300">
                      <span className="font-bold text-amber-200">
                        {isEn
                          ? `Search results for “${searchQuery.trim()}”`
                          : `Kết quả tra cứu cho “${searchQuery.trim()}”`}
                      </span>
                      {searchLoading ? (
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>
                            {isEn
                              ? 'Scanning Den Den Mushi...'
                              : 'Đang dò sóng Den Den Mushi...'}
                          </span>
                        </span>
                      ) : (
                        <span className="font-mono-num text-slate-400">
                          {searchResults.length} {isEn ? 'Pirates' : 'Hải Tặc'}
                        </span>
                      )}
                    </div>

                    {!searchLoading && hasSearchedOnce && searchResults.length === 0 ? (
                      <div className="rounded-xl border border-slate-700/70 bg-slate-900/65 p-4 text-center text-xs text-slate-300">
                        {isEn ? (
                          <>
                            No pirates found matching{' '}
                            <strong className="text-amber-200">{searchQuery.trim()}</strong>.
                            Check the ID, the player name or the invite code!
                          </>
                        ) : (
                          <>
                            Không tìm thấy Hải Tặc nào khớp với{' '}
                            <strong className="text-amber-200">{searchQuery.trim()}</strong>. Hãy
                            kiểm tra lại ID, tên người chơi hoặc mã mời!
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="max-h-[290px] overflow-y-auto pr-1 space-y-2">
                        {searchResults.map((card) => renderPirateRowCard(card, 'SEARCH'))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Pending Incoming Friend Requests (if any) */}
              {incomingRequests.length > 0 && (
                <div className="rounded-2xl border border-amber-400/50 bg-amber-950/20 p-3.5 space-y-2.5 min-w-0">
                  <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-300">
                    <UserPlus className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isEn
                        ? `Pending Alliance Requests (${incomingRequests.length})`
                        : `Lời Mời Liên Minh Đang Chờ (${incomingRequests.length})`}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {incomingRequests.map((reqCard) => renderPirateRowCard(reqCard, 'INCOMING'))}
                  </div>
                </div>
              )}

              {/* Pending Outgoing Sent Friend Requests (waiting for recipient) */}
              {outgoingRequests.length > 0 && (
                <div className="rounded-2xl border border-cyan-400/35 bg-cyan-950/20 p-3.5 space-y-2.5 min-w-0">
                  <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-cyan-300">
                    <span>
                      {isEn
                        ? `Sent Friend Requests (${outgoingRequests.length})`
                        : `Lời Mời Đã Gửi — Đang Chờ Chấp Nhận (${outgoingRequests.length})`}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {outgoingRequests.map((reqCard) => renderPirateRowCard(reqCard, 'OUTGOING'))}
                  </div>
                </div>
              )}

              {/* 3. Sub-tabs: My Friends vs Suggested & Online Pirates */}
              <div className="space-y-3 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setFriendsSubTab('MY_FRIENDS')}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer whitespace-nowrap ${
                        friendsSubTab === 'MY_FRIENDS'
                          ? 'bg-amber-500/25 border-amber-300 text-amber-100 shadow-[0_0_14px_rgba(251,191,36,0.2)]'
                          : 'bg-slate-900/80 border-slate-700 text-slate-300 hover:text-white'
                      }`}
                    >
                      <span>
                        {isEn
                          ? `My Friends (${sortedFriends.length})`
                          : `Bạn Bè Của Tôi (${sortedFriends.length})`}
                      </span>
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-mono-num text-emerald-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        <span>{onlineFriendsCount}</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFriendsSubTab('SUGGESTED')}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer whitespace-nowrap ${
                        friendsSubTab === 'SUGGESTED'
                          ? 'bg-sky-500/25 border-sky-300 text-sky-100 shadow-[0_0_14px_rgba(56,189,248,0.2)]'
                          : 'bg-slate-900/80 border-slate-700 text-slate-300 hover:text-white'
                      }`}
                    >
                      <span>
                        {isEn
                          ? `Suggested & Online Pirates (${suggested.length})`
                          : `Đề Xuất & Hải Tặc Online (${suggested.length})`}
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={hubLoading}
                    onClick={() => void loadFriendsHubData()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-600/70 text-xs font-bold text-slate-200 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${hubLoading ? 'animate-spin' : ''}`} />
                    <span>{isEn ? 'Sync' : 'Đồng bộ'}</span>
                  </button>
                </div>

                {friendsSubTab === 'MY_FRIENDS' ? (
                  sortedFriends.length === 0 ? (
                    <div className="rounded-2xl border border-slate-700/75 bg-[#0c1527]/90 p-8 text-center space-y-3">
                      <Users className="w-10 h-10 text-amber-300/75 mx-auto" />
                      <div className="font-display font-black text-base text-amber-100">
                        {isEn
                          ? 'Your Pirate Fleet awaits its first crewmates!'
                          : 'Hạm Đội Bạn Bè của bạn đang chờ những đồng đội đầu tiên!'}
                      </div>
                      <p className="text-xs text-slate-300 max-w-lg mx-auto">
                        {isEn ? (
                          <>
                            Enter a <strong className="text-amber-300">#ID</strong>,{' '}
                            <strong className="text-amber-300">Captain Name</strong>, or{' '}
                            <strong className="text-sky-300">Invite Code</strong> in the search bar
                            above, or browse online Captains to team up and duel right away!
                          </>
                        ) : (
                          <>
                            Nhập <strong className="text-amber-300">#ID</strong>,{' '}
                            <strong className="text-amber-300">Tên Nhân Vật</strong> hoặc{' '}
                            <strong className="text-sky-300">Mã Mời</strong> ở thanh tìm kiếm phía
                            trên, hoặc khám phá các Thuyền Trưởng đang online để kết bạn và mời đấu
                            phòng ngay!
                          </>
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => setFriendsSubTab('SUGGESTED')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-xs font-black text-slate-950 cursor-pointer whitespace-nowrap"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>
                          {isEn
                            ? 'Explore Suggested & Online Pirates'
                            : 'Khám Phá Hải Tặc Đề Xuất & Online'}
                        </span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5 min-w-0">
                      {sortedFriends.map((friend) => renderPirateRowCard(friend, 'FRIEND_LIST'))}
                    </div>
                  )
                ) : suggested.length === 0 ? (
                  <div className="rounded-2xl border border-slate-700/75 bg-[#0c1527]/90 p-8 text-center text-xs text-slate-300">
                    {isEn
                      ? 'Updating featured Grand Line Captains. Use the Search bar above to look up any Pirate!'
                      : 'Đang cập nhật danh sách Thuyền Trưởng nổi bật trên Đại Hải Trình. Hãy sử dụng ô Tìm Kiếm phía trên để tra cứu bất kỳ Hải Tặc nào!'}
                  </div>
                ) : (
                  <div className="space-y-2.5 min-w-0">
                    {suggested.map((captain) => renderPirateRowCard(captain, 'SUGGESTED'))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            renderDossierBody()
          )}
        </div>

        {/* Favorite 3 Signature Heroes Picker Drawer/Overlay (Own Profile Only) */}
        {favPickerOpen && isViewingSelfDossier && (
          <div
            className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/92 p-3 sm:p-5"
            onClick={() => setFavPickerOpen(false)}
          >
            <div
              className="w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden rounded-3xl border-2 border-amber-400/70 bg-gradient-to-b from-[#101c36] to-[#080e1c] p-4 sm:p-6 text-slate-100 shadow-[0_24px_64px_rgba(0,0,0,0.9)] gap-4 min-w-0"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="shrink-0 flex items-center justify-between gap-2 pb-3 border-b border-slate-700/80">
                <div>
                  <h4 className="inline-flex items-center gap-2 font-display font-black text-base sm:text-lg text-amber-200">
                    <Pencil className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>
                      {isEn
                        ? 'CHOOSE 3 FAVORITE SHOWCASE HEROES'
                        : 'CHỌN 3 TƯỚNG YÊU THÍCH TRƯNG BÀY HỒ SƠ'}
                    </span>
                  </h4>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {isEn
                      ? `Select up to 3 iconic fighters to highlight when friends view your Dossier (${favDraftIds.length}/3 selected).`
                      : `Chọn tối đa 3 Chiến Tướng biểu tượng để hiển thị nổi bật khi bạn bè xem Hồ Sơ của bạn (${favDraftIds.length}/3 đã chọn).`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFavPickerOpen(false)}
                  aria-label={isEn ? 'Close' : 'Đóng'}
                  className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-rose-600 flex items-center justify-center text-slate-200 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Selected 3 Slots Preview */}
              <div className="shrink-0 grid grid-cols-3 gap-2.5 min-w-0">
                {[0, 1, 2].map((slot) => {
                  const fId = favDraftIds[slot];
                  const entry = fId ? FIGHTER_CATALOG[fId] : null;
                  return (
                    <div
                      key={slot}
                      className={`rounded-xl border p-2.5 flex items-center gap-2.5 min-w-0 ${
                        entry
                          ? 'border-amber-400/65 bg-amber-500/10'
                          : 'border-dashed border-slate-600 bg-slate-900/50'
                      }`}
                    >
                      {entry && fId ? (
                        <>
                          <div className="w-11 h-11 rounded-lg overflow-hidden border border-amber-300 shrink-0">
                            <CharacterPortrait id={fId} className="w-full h-full" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[10px] font-bold text-amber-300">
                              {isEn ? `Slot #${slot + 1}` : `Ô #${slot + 1}`}
                            </div>
                            <div className="text-xs font-black text-white truncate">
                              {getLocalizedFighterName(fId, lang)}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleDraftFavoriteHero(fId)}
                            className="text-slate-400 hover:text-rose-300 cursor-pointer shrink-0"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <div className="text-xs text-slate-400 py-2 text-center w-full">
                          {isEn ? `Showcase Slot #${slot + 1}` : `Ô Trưng Bày #${slot + 1}`}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Filter Bar */}
              <div className="shrink-0 flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={favSearchText}
                    onChange={(e) => setFavSearchText(e.target.value)}
                    placeholder={
                      isEn
                        ? 'Filter by hero name or tier (SSS+, S, Luffy, Zoro...)'
                        : 'Lọc theo tên tướng hoặc phẩm chất (SSS+, S, Luffy, Zoro...)'
                    }
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-xs text-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setFavFilterOwnedOnly((v) => !v)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap ${
                    favFilterOwnedOnly
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                >
                  {favFilterOwnedOnly
                    ? isEn
                      ? '✓ Owned Only'
                      : '✓ Chỉ tướng đã sở hữu'
                    : isEn
                      ? 'All 42 Heroes'
                      : 'Tất cả 42 Tướng'}
                </button>
              </div>

              {/* 42-Fighter Grid */}
              <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 pr-1">
                {filteredPickerFighters.map((fId) => {
                  const entry = FIGHTER_CATALOG[fId];
                  const selectedIdx = favDraftIds.indexOf(fId);
                  const isSelected = selectedIdx !== -1;
                  return (
                    <button
                      key={fId}
                      type="button"
                      onClick={() => toggleDraftFavoriteHero(fId)}
                      className={`relative flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all cursor-pointer min-w-0 ${
                        isSelected
                          ? 'border-amber-300 bg-amber-500/20 shadow-[0_0_12px_rgba(251,191,36,0.3)]'
                          : 'border-slate-700/80 bg-slate-900/75 hover:border-slate-500'
                      }`}
                    >
                      <div className="w-11 h-11 rounded-lg overflow-hidden border border-slate-500/70 shrink-0">
                        <CharacterPortrait id={fId} className="w-full h-full" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-white truncate">
                          {getLocalizedFighterName(fId, lang)}
                        </div>
                        <div className="text-[10px] font-black text-amber-300">
                          Tier {entry.tier}
                        </div>
                      </div>
                      {isSelected && (
                        <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 font-black text-[11px] flex items-center justify-center shrink-0">
                          {selectedIdx + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="shrink-0 flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setFavPickerOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  {isEn ? 'Cancel' : 'Hủy'}
                </button>
                <button
                  type="button"
                  disabled={favSaving || favDraftIds.length === 0}
                  onClick={() => void handleSaveFavoriteHeroes()}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-xs font-black text-slate-950 cursor-pointer whitespace-nowrap"
                >
                  <Star className="w-4 h-4 fill-slate-950 shrink-0" />
                  <span>
                    {favSaving
                      ? isEn
                        ? 'Saving...'
                        : 'Đang lưu...'
                      : isEn
                        ? 'Save 3 Showcase Heroes'
                        : 'Lưu 3 Tướng Trưng Bày'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
        <AvatarPickerModal
          open={avatarPickerOpen}
          currentFighterId={localProfile?.showcaseFighterId ?? myCard.showcaseFighterId}
          currentCustomAvatarUrl={localProfile?.customAvatarUrl ?? myCard.customAvatarUrl ?? null}
          currentAvatarFrameId={localProfile?.avatarFrameId ?? myCard.avatarFrameId ?? null}
          currentBannerThemeId={localProfile?.profileBannerTheme ?? myCard.profileBannerTheme ?? null}
          currentBio={localProfile?.profileBio ?? myCard.profileBio ?? ''}
          vipLevel={myCard.vipLevel}
          vipActive={Boolean(localProfile?.vipActive || myCard.isVip)}
          onClose={() => setAvatarPickerOpen(false)}
          onSaved={(res) => {
            setMyCard((prev) => ({
              ...prev,
              showcaseFighterId: res.showcaseFighterId,
              customAvatarUrl: res.customAvatarUrl,
              avatarFrameId: res.avatarFrameId ?? prev.avatarFrameId,
              profileBannerTheme: res.profileBannerTheme ?? prev.profileBannerTheme,
              profileBio: res.profileBio ?? prev.profileBio,
            }));
            setDossier((prev) =>
              prev && prev.uid === (resolvedSelfUid ?? myCard.uid)
                ? {
                    ...prev,
                    showcaseFighterId: res.showcaseFighterId,
                    customAvatarUrl: res.customAvatarUrl,
                    avatarFrameId: res.avatarFrameId ?? prev.avatarFrameId,
                    profileBannerTheme: res.profileBannerTheme ?? prev.profileBannerTheme,
                    profileBio: res.profileBio ?? prev.profileBio,
                  }
                : prev
            );
            showToast(
              'success',
              isEn
                ? 'Profile photo, VIP sparkling border & bio updated!'
                : 'Đã cập nhật ảnh hồ sơ, viền VIP lấp lánh & chữ ký!'
            );
          }}
        />
      </div>
    </div>
  );
};

/**
 * Dedicated companion export when a caller wants to mount or open the Player Profile Dossier view directly.
 */
export const PlayerProfileDossierModal: React.FC<
  Omit<FriendsAndProfileModalProps, 'initialMode'> & {
    targetUidOrName?: string | null;
  }
> = ({ targetUidOrName, initialTargetUidOrName, ...rest }) => {
  return (
    <FriendsAndProfileModal
      {...rest}
      initialMode="MY_PROFILE"
      initialTargetUidOrName={targetUidOrName ?? initialTargetUidOrName ?? null}
    />
  );
};

export default FriendsAndProfileModal;
