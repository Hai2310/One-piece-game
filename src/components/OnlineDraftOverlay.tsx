import { PlayerTag } from './TeamChat';
import { RiftBuildInlinePanel } from './RiftBuilds';
import { MapDuelOverlay } from './MapDuelOverlay';
import { DraftHall } from './draft/DraftHall';
import type { DuelCue } from './draft/RpsStage';
import { isDraftLane, type DraftLane } from '../../shared/draftLanes';
import { useWideScreen } from '../ui/useWideScreen';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  Ban,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Crown,
  Link2,
  Lock,
  LogOut,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Search,
  Send,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  UserPlus,
  Users,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { SpellIcon, PetThumb } from './DraftIcons';
import { prefetchSkinModels } from './skinPrefetch';
import { HeroRoleChips } from './DraftIcons';
import { getHeroRole, type HeroRole } from '../../shared/heroRoles';
import {
  ALL_FIGHTER_IDS,
  FIGHTER_CATALOG,
  getSkinsForFighter,
  type ExcitementTier,
  type FighterId,
} from '../../shared/economyCatalog';
import {
  INITIAL_BOUNTY_ELO,
  MOBA_SUMMONER_SPELLS,
  calculateBountyRankTier,
  formatBountyCompact,
  getBountyTierMeta,
  type BountyRankTier,
} from '../../shared/combatConstants';
import {
  normalizeOnlineQueueMode,
  type MatchSlot,
  type MobaSummonerSpellId,
  type OnlineQueueMode,
  type PlayerPublicSummary,
} from '../../shared/protocol';
import {
  PETS_CATALOG,
  clampPetLevel,
  getPetById,
  type PetId,
} from '../../shared/petsCatalog';
import {
  BATTLE_ITEMS_CATALOG,
  type BattleItemId,
} from '../../shared/battleItemsCatalog';
import {
  MOBA_DRAFT_TURNS,
  canPickFighterInMobaDraft,
} from '../../shared/mobaRules';
import { useI18n } from '../i18n';
import {
  getLocalizedFighterName,
  getLocalizedModeLabel,
  getLocalizedPetName,
  getLocalizedServerNotice,
  getLocalizedSkinName,
  getShortSkinName,
} from '../i18n/catalogLocalization';
import {
  DEFAULT_STARTER_SHIP_ID,
  SHIPS_CATALOG,
  SHIPS_WEAKEST_TO_STRONGEST,
  buildSortedTeamShipPool,
  clampShipLevel,
  computeShipCombatBonuses,
  isValidShipId,
  type ShipId,
} from '../../shared/shipsCatalog';
import {
  liveOpsClient,
  type ClientUserProfile,
  type RealtimeStateSnapshot,
} from '../network/LiveOpsClient';
import { CharacterPortrait } from './FighterEmblem';
import { DraftSeats, DraftSeatsLine } from './DraftSeats';
import { SkinVisualThumbnail } from './SkinVisualThumbnail';
import { DraggableHorizontalStrip } from './DraggableHorizontalStrip';
import { HeroStageArea } from '../ui/HeroStageArea';
import type { StageArea } from '../game/CameraRig';
import { readRankedRp, readTopPlace, type RankedQueueMode } from '../../shared/rankedLadder';
import { RankEmblem, RankName } from './RankEmblem';
import { resolveProfileShipState } from './ShipDockModal';
import { TeamVoiceChatWidget } from './TeamVoiceChatWidget';
import {
  TeamShipVotingCouncilPanel,
  inferSquadmateShipInventory,
  type ExtendedShipRoomFields,
  type RoomShipChatMessage,
  type TeamShipMemberInput,
} from './RankedSubScreens';

interface OnlineDraftOverlayProps {
  profile: ClientUserProfile | null;
  rtState: RealtimeStateSnapshot;
  onCancelQueue: () => void;
  onLeavePrivateRoom: () => void;
  onJoinRoomByCode: (code: string) => void;
  onSelectDraft: (params: {
    fighterId: FighterId;
    squadIds?: [FighterId, FighterId, FighterId];
    skinId?: string;
    locked: boolean;
  }) => void;
  onPreviewHero3D?: (fighterId: FighterId, skinId?: string) => void;
  onRotateModel?: (deltaYaw: number) => void;
  onZoomModel?: (deltaZoom: number) => void;
  onResetZoom?: () => void;
  /** The part of the screen left free for the 3D hero, so the camera can put the hero there. */
  onStageArea?: (area: StageArea | null) => void;
  selectedPetId?: PetId | null;
  onSelectPet?: (petId: PetId | null) => void;
  selectedSummonerSpellId?: MobaSummonerSpellId;
  onSelectSummonerSpell?: (spellId: MobaSummonerSpellId) => void;
  selectedBattleItemIds?: BattleItemId[];
  onSelectBattleItems?: (itemIds: BattleItemId[]) => void;
  suppressPrivateRoomModal?: boolean;
  /** Sound for the captains' duel. */
  onDuelCue?: (cue: DuelCue) => void;
}

interface IncomingRoomInvite {
  id: string;
  roomCode: string;
  mode: OnlineQueueMode;
  fromUid: string;
  fromUsername: string;
  fromBountyElo: number;
  fromFighterId: FighterId;
  receivedAtMs: number;
}

interface NormalizedParticipant {
  slot: number;
  team: 1 | 2;
  uid: string;
  username: string;
  bountyElo: number;
  rankTier: BountyRankTier;
  /** Null when the server sent no rank (bots, bosses): no emblem then. */
  rankedRp: number | null;
  topPlace: number | null;
  wins: number;
  isVip: boolean;
  isBot: boolean;
  fighterId: FighterId;
  squadIds: [FighterId, FighterId, FighterId];
  skinId: string;
  locked: boolean;
  ownedShips?: string[];
  shipLevels?: Record<string, number>;
  equippedShipId?: string | null;
  equippedShipLevel?: number;
  /** 5v5 only. */
  lane?: DraftLane;
  laneSet?: boolean;
  spellId?: MobaSummonerSpellId;
  petId?: string | null;
}

interface QuickInviteFriendItem {
  uid: string;
  username: string;
  bountyElo: number;
  rankTier: BountyRankTier;
  rankedRp: number | null;
  topPlace: number | null;
  fighterId: FighterId;
  isOnline: boolean;
  statusLabel: string;
  isFriend: boolean;
  isVip: boolean;
}

type DraftStageId = 'HERO_PICK' | 'SHIP_DRAFT' | 'BAN_PICK';

type ExtendedDraftPayload = {
  roomCode?: string;
  mode?: OnlineQueueMode;
  secondsRemaining?: number;
  stageId?: string;
  draftStage?: DraftStageId;
  banPickPhase?: 'BAN' | 'PICK';
  activeTurnIndex?: number;
  activeTurnSlots?: MatchSlot[];
  activeTurnTeam?: 1 | 2;
  turnSecondsRemaining?: number;
  bannedFighterIds?: FighterId[];
  banHistory?: Array<{ slot: MatchSlot; team: 1 | 2; fighterId: FighterId }>;
  shipDraftSecondsRemaining?: number;
  team1ShipLocked?: boolean;
  team2ShipLocked?: boolean;
  team1ShipRandomized?: boolean;
  team2ShipRandomized?: boolean;
  team1VotedShip?: { shipId?: string; level?: number } | null;
  team2VotedShip?: { shipId?: string; level?: number } | null;
  shipVotes?: Record<string, string>;
  selectedTeamShipId?: string;
  selectedTeamShipLevel?: number;
  shipChatMessages?: RoomShipChatMessage[];
  players?: unknown[];
  participants?: unknown[];
};

type ExtendedRtSnapshot = RealtimeStateSnapshot & {
  privateRoomCode?: string | null;
  privateRoomParticipants?: unknown[];
  draft?: ExtendedDraftPayload | null;
};

const MODE_LABELS_VI: Record<string, string> = {
  RANKED_1V1: '1v1 Solo · 3 Tướng Luân Phiên (∞)',
  RANKED_1V1_TEAM_RELAY: '1v1 Luân Phiên · Phòng 3 Người (∞)',
  RANKED_3V3: '5v5 MOBA Grand Line Rift (10 Người Chơi)',
  COOP_BOSS_RAID: 'Co-op Boss Raid (Săn Tứ Hoàng 3 Người)',
  TREASURE_RUSH_2V2: '2v2 Kho Báu Đấu Đội (Tranh 3 Rương)',
};

const MODE_LABELS_EN: Record<string, string> = {
  RANKED_1V1: '1v1 Solo · 3-Hero Relay (∞)',
  RANKED_1V1_TEAM_RELAY: '1v1 Tag Relay · 3-Player Team (∞)',
  RANKED_3V3: '5v5 MOBA Grand Line Rift (10 Players)',
  COOP_BOSS_RAID: 'Co-op Boss Raid (3-Player Yonko Hunt)',
  TREASURE_RUSH_2V2: '2v2 Treasure Rush (3-Node Clash)',
};

const MODE_SHORT_BADGES: Record<string, { vi: string; en: string }> = {
  RANKED_1V1: { vi: '1V1 (3 TƯỚNG)', en: '1V1 (3 HEROES)' },
  RANKED_1V1_TEAM_RELAY: { vi: '3 NGƯỜI LUÂN PHIÊN', en: '3-PLAYER RELAY' },
  RANKED_3V3: { vi: 'MOBA 5V5', en: 'MOBA 5V5' },
  COOP_BOSS_RAID: { vi: 'BOSS RAID', en: 'BOSS RAID' },
  TREASURE_RUSH_2V2: { vi: '2V2 KHO BÁU', en: '2V2 TREASURE' },
};

function safeFighterId(raw: unknown, fallback: FighterId = 'luffy'): FighterId {
  if (typeof raw === 'string' && raw in FIGHTER_CATALOG) {
    return raw as FighterId;
  }
  return fallback;
}

/** The ranked queue of a room or draft; undefined for a mode without a rank of its own. */
function rankedQueueOf(mode: OnlineQueueMode): RankedQueueMode | undefined {
  return mode === 'RANKED_1V1' || mode === 'RANKED_1V1_TEAM_RELAY' || mode === 'TREASURE_RUSH_2V2' || mode === 'RANKED_3V3'
    ? mode
    : undefined;
}

function normalizeParticipantEntry(
  raw: unknown,
  index: number,
  queue?: RankedQueueMode
): NormalizedParticipant | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const prof =
    obj.profile && typeof obj.profile === 'object'
      ? (obj.profile as Partial<PlayerPublicSummary> & Record<string, unknown>)
      : null;

  const uid = String(prof?.uid ?? obj.uid ?? `slot_${index + 1}`).trim();
  const username = String(prof?.username ?? obj.username ?? `Thuyền Trưởng #${index + 1}`).trim();
  const bountyElo = Math.max(
    0,
    Number(prof?.bountyElo ?? obj.bountyElo ?? INITIAL_BOUNTY_ELO) || INITIAL_BOUNTY_ELO
  );

  const rawTier = String(prof?.rankTier ?? obj.rankTier ?? '');
  const validTiers: BountyRankTier[] = [
    'ROOKIE',
    'SUPERNOVA',
    'WARLORD',
    'COMMANDER',
    'EMPEROR',
    'PIRATE_KING',
  ];
  const rankTier: BountyRankTier = validTiers.includes(rawTier as BountyRankTier)
    ? (rawTier as BountyRankTier)
    : calculateBountyRankTier(bountyElo);

  const fighterId = safeFighterId(
    obj.fighterId ?? prof?.showcaseFighterId ?? obj.showcaseFighterId,
    'luffy'
  );
  const rawSquad = Array.isArray(obj.squadIds) ? obj.squadIds : [];
  const squadIds: [FighterId, FighterId, FighterId] = [
    safeFighterId(rawSquad[0], fighterId),
    safeFighterId(rawSquad[1], 'zoro'),
    safeFighterId(rawSquad[2], 'sanji'),
  ];

  const slot = Math.max(1, Math.floor(Number(obj.slot ?? index + 1) || index + 1));
  const team: 1 | 2 = Number(obj.team) === 2 ? 2 : 1;
  const wins = Math.max(0, Math.floor(Number(prof?.wins ?? obj.wins ?? 0) || 0));
  const isVip = Boolean(prof?.isVip ?? obj.isVip);
  const isBot = Boolean(prof?.isBot ?? obj.isBot ?? uid.startsWith('bot_'));
  const locked = Boolean(obj.locked ?? obj.draftLocked);
  const skinId = typeof obj.skinId === 'string' ? obj.skinId : 'skin_default';

  const rawOwnedShips = Array.isArray(obj.ownedShips)
    ? obj.ownedShips.map(String)
    : Array.isArray(prof?.ownedShips)
      ? (prof.ownedShips as unknown[]).map(String)
      : undefined;
  const rawShipLevels =
    obj.shipLevels && typeof obj.shipLevels === 'object'
      ? (obj.shipLevels as Record<string, number>)
      : prof?.shipLevels && typeof prof.shipLevels === 'object'
        ? (prof.shipLevels as Record<string, number>)
        : undefined;
  const equippedShipId =
    typeof obj.equippedShipId === 'string'
      ? obj.equippedShipId
      : typeof prof?.equippedShipId === 'string'
        ? prof.equippedShipId
        : null;
  const equippedShipLevel =
    typeof obj.equippedShipLevel === 'number'
      ? obj.equippedShipLevel
      : typeof prof?.equippedShipLevel === 'number'
        ? prof.equippedShipLevel
        : undefined;

  return {
    slot,
    team,
    uid,
    username,
    bountyElo,
    rankTier,
    rankedRp: readRankedRp(prof?.rankedRp ?? obj.rankedRp, queue),
    topPlace: readTopPlace(prof?.topRank ?? obj.topRank),
    wins,
    isVip,
    isBot,
    fighterId,
    squadIds,
    skinId,
    locked,
    ownedShips: rawOwnedShips,
    shipLevels: rawShipLevels,
    equippedShipId,
    equippedShipLevel,
    ...(isDraftLane(obj.lane)
      ? { lane: obj.lane, laneSet: obj.laneSet === true, spellId: obj.spellId as MobaSummonerSpellId | undefined, petId: typeof obj.petId === 'string' ? obj.petId : null }
      : {}),
  };
}

function buildOverlayTeamShipMembers(
  allies: readonly NormalizedParticipant[],
  profile: ClientUserProfile | null,
  targetCount: 2 | 3 | 5
): TeamShipMemberInput[] {
  const myUid = profile?.uid ?? allies[0]?.uid ?? 'local_captain';
  const shipState = resolveProfileShipState(profile);
  const myEqLv = shipState.shipLevels[shipState.equippedShipId] ?? 1;

  const list: TeamShipMemberInput[] = allies.map((p) => {
    if (p.uid === myUid) {
      return {
        uid: p.uid,
        username: p.username,
        fighterId: p.fighterId,
        bountyElo: p.bountyElo,
        isBot: false,
        ownedShips: shipState.ownedShips,
        shipLevels: shipState.shipLevels,
        equippedShipId: shipState.equippedShipId,
        equippedShipLevel: myEqLv,
      };
    }
    return inferSquadmateShipInventory({
      uid: p.uid,
      username: p.username,
      fighterId: p.fighterId,
      bountyElo: p.bountyElo,
      isBot: p.isBot,
      ownedShips: p.ownedShips,
      shipLevels: p.shipLevels,
      equippedShipId: p.equippedShipId,
      equippedShipLevel: p.equippedShipLevel,
      enrichCanonForAi: p.isBot || !p.ownedShips || p.ownedShips.length === 0,
    });
  });

  // Ensure full 2v2 or 5v5 squad pool if Tag-Team / Standby seats aren't populated yet
  const lead = allies.find((p) => p.uid === myUid) ?? allies[0];
  const fallbackSquadIds: readonly FighterId[] = lead?.squadIds ?? ['luffy', 'law_surgeon', 'marco_phoenix'];
  while (list.length < targetCount) {
    const nextIdx = list.length;
    const subHeroId = fallbackSquadIds[nextIdx] ?? (nextIdx === 1 ? 'law_surgeon' : 'marco_phoenix');
    const subCat = FIGHTER_CATALOG[subHeroId] ?? FIGHTER_CATALOG.zoro;
    list.push(
      inferSquadmateShipInventory({
        uid: `draft_squad_sub_${nextIdx + 1}_${subHeroId}`,
        username: `${subCat.commercialName} (Đội #${nextIdx + 1})`,
        fighterId: subHeroId,
        bountyElo: subCat.loreBounty ?? 1_100_000_000,
        isBot: true,
        enrichCanonForAi: true,
      })
    );
  }

  return list;
}

function parseQuickFriendsPayload(payload: unknown, myUid?: string): QuickInviteFriendItem[] {
  const map = new Map<string, QuickInviteFriendItem>();
  const ingest = (arr: unknown, defaultFriend: boolean) => {
    if (!Array.isArray(arr)) return;
    for (const entry of arr) {
      if (!entry || typeof entry !== 'object') continue;
      const r = entry as Record<string, unknown>;
      const uid = String(r.uid ?? r.id ?? '').trim();
      const username = String(r.username ?? r.displayName ?? '').trim();
      if (!uid || !username || (myUid && uid === myUid)) continue;
      const bountyElo = Math.max(
        0,
        Number(r.bountyElo ?? r.bounty ?? INITIAL_BOUNTY_ELO) || INITIAL_BOUNTY_ELO
      );
      const rawStatus = String(r.status ?? r.presence ?? r.presenceStatus ?? '').toUpperCase();
      const isOnline =
        typeof r.isOnline === 'boolean'
          ? r.isOnline
          : typeof r.online === 'boolean'
            ? r.online
            : rawStatus !== '' && !rawStatus.includes('OFFLINE');

      const statusLabel =
        typeof r.statusLabel === 'string' && r.statusLabel.trim()
          ? r.statusLabel.trim().replace(/^[^\p{L}\p{N}]+/u, '')
          : isOnline
            ? rawStatus.includes('MATCH') || rawStatus.includes('ACTIVE')
              ? 'Đang Trong Trận'
              : rawStatus.includes('ROOM') || rawStatus.includes('QUEUE')
                ? 'Đang Tạo Phòng'
                : 'Online · Sảnh Chờ'
            : 'Offline · Gần đây';

      const isFriend =
        typeof r.isFriend === 'boolean' || typeof r.isCrewmate === 'boolean'
          ? Boolean(r.isFriend || r.isCrewmate)
          : defaultFriend;

      const prev = map.get(uid);
      map.set(uid, {
        uid,
        username,
        bountyElo,
        rankTier: calculateBountyRankTier(bountyElo),
        rankedRp: readRankedRp(r.rankedRp),
        topPlace: readTopPlace(r.topRank),
        fighterId: safeFighterId(r.showcaseFighterId ?? r.fighterId),
        isOnline: prev ? prev.isOnline || isOnline : isOnline,
        statusLabel,
        isFriend: prev ? prev.isFriend || isFriend : isFriend,
        isVip: Boolean(r.isVip || r.vipActive),
      });
    }
  };

  if (Array.isArray(payload)) {
    ingest(payload, false);
  } else if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    ingest(obj.friends, true);
    ingest(obj.onlineFriends, true);
    ingest(obj.offlineFriends, true);
    ingest(obj.onlineCaptains, false);
    ingest(obj.onlinePlayers, false);
    ingest(obj.suggested, false);
    ingest(obj.captains, false);
  }

  return Array.from(map.values()).sort((a, b) => {
    if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
    if (a.isFriend !== b.isFriend) return a.isFriend ? -1 : 1;
    return b.bountyElo - a.bountyElo;
  });
}

const ConquerorVsCrestSvg: React.FC<{ large?: boolean }> = ({ large = false }) => (
  <div
    className={`relative inline-flex items-center justify-center select-none shrink-0 ${
      large ? 'h-24 w-24 sm:h-28 sm:w-28' : 'h-14 w-14 sm:h-16 sm:w-16'
    }`}
  >
    <svg viewBox="0 0 120 120" className="w-full h-full overflow-visible drop-shadow-[0_0_24px_rgba(244,63,94,0.8)]">
      <defs>
        <linearGradient id="vs-gold-crimson" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="45%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#ef4444" />
        </linearGradient>
      </defs>
      {/* Jagged Haki Lightning Bolts */}
      <path
        d="M60,2 L48,36 L68,42 L38,84 L58,76 L46,118"
        fill="none"
        stroke="#f43f5e"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14,26 L40,50 L26,62 L52,82"
        fill="none"
        stroke="#22d3ee"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M106,26 L80,50 L94,62 L68,82"
        fill="none"
        stroke="#fbbf24"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <polygon
        points="60,14 102,36 94,86 60,106 26,86 18,36"
        fill="#090d1a"
        stroke="url(#vs-gold-crimson)"
        strokeWidth="3.5"
      />
      <text
        x="60"
        y="71"
        textAnchor="middle"
        fill="url(#vs-gold-crimson)"
        stroke="#020617"
        strokeWidth="4"
        paintOrder="stroke"
        fontSize="36"
        fontWeight="900"
        fontFamily="Impact, system-ui, sans-serif"
        letterSpacing="2"
      >
        VS
      </text>
    </svg>
  </div>
);

export const OnlineDraftOverlay: React.FC<OnlineDraftOverlayProps> = ({
  profile,
  rtState,
  onCancelQueue,
  onLeavePrivateRoom,
  onJoinRoomByCode,
  onSelectDraft,
  onPreviewHero3D,
  onRotateModel,
  onZoomModel,
  onResetZoom,
  onStageArea,
  selectedPetId: selectedPetIdProp,
  onSelectPet,
  selectedSummonerSpellId: selectedSummonerSpellProp,
  onSelectSummonerSpell,
  selectedBattleItemIds: selectedBattleItemsProp,
  onSelectBattleItems,
  suppressPrivateRoomModal = false,
  onDuelCue,
}) => {
  const { lang, isEn } = useI18n();
  const wide = useWideScreen();
  const resolveModeLabel = (mode: string) => {
    const norm = normalizeOnlineQueueMode(mode);
    const localized = getLocalizedModeLabel(norm, lang);
    if (localized && localized !== norm) return localized;
    return (isEn ? MODE_LABELS_EN[norm] : MODE_LABELS_VI[norm]) ?? norm;
  };
  const resolveModeShortBadge = (mode: string) => {
    const norm = normalizeOnlineQueueMode(mode);
    const b = MODE_SHORT_BADGES[norm];
    return b ? (isEn ? b.en : b.vi) : norm;
  };

  const [copiedRoom, setCopiedRoom] = useState(false);
  const [incomingInvite, setIncomingInvite] = useState<IncomingRoomInvite | null>(null);
  const [wsRoomParticipants, setWsRoomParticipants] = useState<{
    roomCode: string;
    list: NormalizedParticipant[];
  } | null>(null);

  // Private Squad Room state
  const [isRoomMinimized, setIsRoomMinimized] = useState(false);
  const [quickFriends, setQuickFriends] = useState<QuickInviteFriendItem[]>([]);
  const [quickFilter, setQuickFilter] = useState<'ALL' | 'ONLINE' | 'OFFLINE'>('ALL');
  const [quickAddInput, setQuickAddInput] = useState('');
  const [loadingQuickFriends, setLoadingQuickFriends] = useState(false);
  const [invitedFriendMap, setInvitedFriendMap] = useState<
    Record<string, 'INVITED' | 'LINK_COPIED'>
  >({});
  const [roomToast, setRoomToast] = useState<string | null>(null);
  const roomToastTimerRef = useRef<number | null>(null);

  // Match-Found VS Clash & Draft state
  const [showVsClashSplash, setShowVsClashSplash] = useState(false);
  const lastSplashRoomRef = useRef<string | null>(null);
  const [draftRoleFilter, setDraftRoleFilter] = useState<HeroRole | 'ALL'>('ALL');
  const [draftTierFilter, setDraftTierFilter] = useState<
    'ALL' | 'UNLOCKED' | 'TOP_SSS' | 'HIGH_SS_S' | 'MID_A_C'
  >('ALL');
  const [draftSearch, setDraftSearch] = useState('');
  const [heroPanelTab, setHeroPanelTab] = useState<'heroes' | 'loadout'>('heroes');
  const [fallbackPetId, setFallbackPetId] = useState<PetId | null>(
    (profile?.equippedPetId as PetId | null) ?? null
  );
  const [fallbackSummonerSpell, setFallbackSummonerSpell] =
    useState<MobaSummonerSpellId>('flash');
  const [fallbackBattleItems, setFallbackBattleItems] = useState<BattleItemId[]>([
    'item_sanji_meat',
  ]);
  const previewDragRef = useRef<{ active: boolean; lastX: number }>({
    active: false,
    lastX: 0,
  });
  const [selectedBanTarget, setSelectedBanTarget] = useState<FighterId | null>(null);
  const [draftShipScope, setDraftShipScope] = useState<'OWNED' | 'ALL'>('OWNED');
  const [chosenDraftShipId, setChosenDraftShipId] = useState<ShipId>(() =>
    resolveProfileShipState(profile).equippedShipId
  );
  const [localShipLockSent, setLocalShipLockSent] = useState(false);
  const [soloRelayPicks, setSoloRelayPicks] = useState<[FighterId, FighterId, FighterId]>(() => {
    const eq = profile?.equippedSquadIds;
    const f0 = (eq?.[0] && eq[0] in FIGHTER_CATALOG ? eq[0] : profile?.showcaseFighterId) ?? 'luffy';
    const pool = ALL_FIGHTER_IDS.filter((id) => id !== f0);
    const f1 = eq?.[1] && eq[1] !== f0 && eq[1] in FIGHTER_CATALOG ? eq[1] : (pool[0] ?? 'zoro');
    const pool2 = pool.filter((id) => id !== f1);
    const f2 = eq?.[2] && eq[2] !== f0 && eq[2] !== f1 && eq[2] in FIGHTER_CATALOG ? eq[2] : (pool2[0] ?? 'sanji');
    return [f0, f1, f2];
  });
  const [activeSoloPickSlot, setActiveSoloPickSlot] = useState<0 | 1 | 2>(0);
  const extRt = rtState as ExtendedRtSnapshot;
  const activeDraftRaw = (rtState.draftState ?? extRt.draft ?? null) as ExtendedDraftPayload | null;
  const activeDraftStage: DraftStageId =
    activeDraftRaw?.draftStage === 'SHIP_DRAFT'
      ? 'SHIP_DRAFT'
      : activeDraftRaw?.draftStage === 'BAN_PICK'
        ? 'BAN_PICK'
        : 'HERO_PICK';
  const activePrivateRoomCode =
    rtState.privateRoom?.roomCode ?? extRt.privateRoomCode ?? null;
  const hasActivePrivateRoom = Boolean(activePrivateRoomCode && !activeDraftRaw);

  const showRoomNotice = useCallback((msg: string) => {
    setRoomToast(msg);
    if (roomToastTimerRef.current !== null) {
      window.clearTimeout(roomToastTimerRef.current);
    }
    roomToastTimerRef.current = window.setTimeout(() => {
      setRoomToast(null);
      roomToastTimerRef.current = null;
    }, 3600);
  }, []);

  // Listen for real-time incoming room invites (`room_invite_received`) & private room roster updates!
  useEffect(() => {
    const unsub = liveOpsClient.onServerPacket((rawPacket) => {
      const pkt = rawPacket as unknown as Record<string, unknown>;
      const pktType = String(pkt.type ?? '');

      if (pktType === 'room_invite_received') {
        const inner =
          pkt.invite && typeof pkt.invite === 'object'
            ? (pkt.invite as Record<string, unknown>)
            : pkt;
        const hostObj =
          inner.from && typeof inner.from === 'object'
            ? (inner.from as Record<string, unknown>)
            : inner.host && typeof inner.host === 'object'
              ? (inner.host as Record<string, unknown>)
              : null;

        const roomCode = String(inner.roomCode ?? pkt.roomCode ?? '')
          .trim()
          .toUpperCase();
        if (!roomCode) return;

        const rawMode = String(inner.mode ?? pkt.mode ?? 'RANKED_1V1') as OnlineQueueMode;
        const fromUid = String(inner.fromUid ?? hostObj?.uid ?? inner.uid ?? 'captain');
        const fromUsername = String(
          inner.fromUsername ?? hostObj?.username ?? inner.username ?? 'Thuyền Trưởng Đồng Minh'
        );
        const fromBountyElo = Math.max(
          0,
          Number(
            inner.fromBountyElo ?? hostObj?.bountyElo ?? inner.bountyElo ?? INITIAL_BOUNTY_ELO
          ) || INITIAL_BOUNTY_ELO
        );
        const fromFighterId = safeFighterId(
          inner.fromFighterId ??
            inner.showcaseFighterId ??
            hostObj?.showcaseFighterId ??
            hostObj?.fighterId,
          'luffy'
        );

        setIncomingInvite({
          id: `${roomCode}_${Date.now()}`,
          roomCode,
          mode: rawMode,
          fromUid,
          fromUsername,
          fromBountyElo,
          fromFighterId,
          receivedAtMs: Date.now(),
        });
        return;
      }

      if (
        pktType === 'private_room_ready' ||
        pktType === 'private_room_updated' ||
        pktType === 'private_room_state' ||
        pktType === 'room_participants'
      ) {
        const rCode = String(pkt.roomCode ?? '').trim().toUpperCase();
        const rawList = Array.isArray(pkt.participants)
          ? pkt.participants
          : Array.isArray(pkt.players)
            ? pkt.players
            : null;
        if (rCode && rawList) {
          const parsed = rawList
            .map((item, idx) => normalizeParticipantEntry(item, idx))
            .filter((x): x is NormalizedParticipant => x !== null);
          setWsRoomParticipants({ roomCode: rCode, list: parsed });
        }
      }
    });

    return () => {
      unsub();
      if (roomToastTimerRef.current !== null) {
        window.clearTimeout(roomToastTimerRef.current);
      }
    };
  }, []);

  // Auto-expand waiting room modal whenever a fresh roomCode is created/joined
  useEffect(() => {
    if (activePrivateRoomCode) {
      setIsRoomMinimized(false);
    }
  }, [activePrivateRoomCode]);

  // Clear incoming invite if user already entered that room or entered a draft
  useEffect(() => {
    if (!incomingInvite) return;
    if (
      activePrivateRoomCode === incomingInvite.roomCode ||
      activeDraftRaw?.roomCode === incomingInvite.roomCode
    ) {
      setIncomingInvite(null);
    }
  }, [activeDraftRaw?.roomCode, activePrivateRoomCode, incomingInvite]);

  // Fetch quick-invite friends while Private Squad Room Lobby is active
  const fetchRoomFriends = useCallback(
    async (manual = false) => {
      if (manual) setLoadingQuickFriends(true);
      try {
        const socialClient = liveOpsClient as unknown as {
          fetchSocialCaptains?: () => Promise<unknown[]>;
        };
        if (typeof socialClient.fetchSocialCaptains === 'function') {
          const list = await socialClient.fetchSocialCaptains();
          const parsed = parseQuickFriendsPayload(list, profile?.uid);
          if (parsed.length > 0) {
            setQuickFriends(parsed);
            return;
          }
        }

        const res = await fetch('/api/social/friends', {
          method: 'GET',
          credentials: 'include',
          headers: { Accept: 'application/json' },
        });
        if (res.ok) {
          const data: unknown = await res.json().catch(() => null);
          setQuickFriends(parseQuickFriendsPayload(data, profile?.uid));
        }
      } catch {
        // Keep the last list: a lost request says nothing about who is online.
      } finally {
        if (manual) setLoadingQuickFriends(false);
      }
    },
    [profile?.uid]
  );

  useEffect(() => {
    if (!hasActivePrivateRoom) return;
    void fetchRoomFriends(false);
    const interval = window.setInterval(() => {
      void fetchRoomFriends(false);
    }, 8000);
    return () => window.clearInterval(interval);
  }, [fetchRoomFriends, hasActivePrivateRoom]);

  // Trigger 1.8-second Full-Screen Diagonal Conqueror Haki VS Clash Banner whenever a new match draft starts!
  const activeDraftRoomCode = activeDraftRaw?.roomCode ?? null;
  const activeDraftMode = activeDraftRaw?.mode
    ? normalizeOnlineQueueMode(activeDraftRaw.mode)
    : null;

  useEffect(() => {
    setLocalShipLockSent(false);
    setSelectedBanTarget(null);
    setHeroPanelTab('heroes');
    setChosenDraftShipId(resolveProfileShipState(profile).equippedShipId);
  }, [activeDraftRoomCode, activeDraftStage, activeDraftRaw?.activeTurnIndex, profile]);

  const effectivePetId =
    selectedPetIdProp !== undefined ? selectedPetIdProp : fallbackPetId;
  const effectiveSummonerSpellId =
    selectedSummonerSpellProp ?? fallbackSummonerSpell;
  const effectiveBattleItemIds =
    selectedBattleItemsProp ?? fallbackBattleItems;

  const setActivePetChoice = useCallback(
    (petId: PetId | null) => {
      setFallbackPetId(petId);
      onSelectPet?.(petId);
    },
    [onSelectPet]
  );

  const setActiveSummonerChoice = useCallback(
    (spellId: MobaSummonerSpellId) => {
      setFallbackSummonerSpell(spellId);
      onSelectSummonerSpell?.(spellId);
    },
    [onSelectSummonerSpell]
  );

  // The room shows everybody's spell and pet: say what this player brings when the draft opens and on every change.
  const mobaDraftRoom = activeDraftRaw && activeDraftMode === 'RANKED_3V3' ? activeDraftRoomCode : null;
  useEffect(() => {
    if (mobaDraftRoom) liveOpsClient.sendDraftSetup({ spellId: effectiveSummonerSpellId, petId: effectivePetId });
  }, [mobaDraftRoom, effectiveSummonerSpellId, effectivePetId]);

  const setActiveBattleItemsChoice = useCallback(
    (items: BattleItemId[]) => {
      setFallbackBattleItems(items);
      onSelectBattleItems?.(items);
    },
    [onSelectBattleItems]
  );

  // Sync live 3D showcase hero & outfit whenever the online draft is picking/banning heroes
  const topPreviewTarget = useMemo(() => {
    if (!activeDraftRaw || activeDraftStage === 'SHIP_DRAFT') {
      return null;
    }
    const rawPlayers = Array.isArray(activeDraftRaw.players)
      ? activeDraftRaw.players
      : Array.isArray((activeDraftRaw as { participants?: unknown[] }).participants)
        ? (activeDraftRaw as { participants: unknown[] }).participants
        : [];
    const list = rawPlayers
      .map((p, idx) => normalizeParticipantEntry(p, idx))
      .filter((x): x is NormalizedParticipant => x !== null);
    const myUid = profile?.uid ?? '';
    const me = list.find((p) => p.uid === myUid) ?? list[0];
    const mode = normalizeOnlineQueueMode(activeDraftRaw.mode);
    const isBanPhase =
      mode === 'RANKED_3V3' &&
      (activeDraftStage === 'BAN_PICK' || activeDraftStage === 'HERO_PICK') &&
      activeDraftRaw.banPickPhase === 'BAN';

    const heroId: FighterId =
      isBanPhase && selectedBanTarget
        ? selectedBanTarget
        : mode === 'RANKED_1V1'
          ? (soloRelayPicks[activeSoloPickSlot] ?? me?.fighterId ?? 'luffy')
          : (me?.fighterId ?? 'luffy');

    const skins = getSkinsForFighter(heroId);
    const mySkin = me?.skinId ?? 'skin_default';
    const preferred =
      profile?.loadouts[heroId]?.equippedSkinId &&
      (profile.loadouts[heroId].equippedSkinId === 'skin_default' ||
        profile.ownedSkins.includes(profile.loadouts[heroId].equippedSkinId))
        ? profile.loadouts[heroId].equippedSkinId
        : 'skin_default';
    const skinId =
      isBanPhase && selectedBanTarget
        ? 'skin_default'
        : skins.some(
              (sk) =>
                sk.id === mySkin &&
                (sk.id === 'skin_default' || Boolean(profile?.ownedSkins.includes(sk.id)))
            )
          ? mySkin
          : preferred;

    return { heroId, skinId };
  }, [
    activeDraftRaw,
    activeDraftStage,
    activeSoloPickSlot,
    profile?.loadouts,
    profile?.ownedSkins,
    profile?.uid,
    selectedBanTarget,
    soloRelayPicks,
  ]);

  useEffect(() => {
    if (!topPreviewTarget) return;
    onPreviewHero3D?.(topPreviewTarget.heroId, topPreviewTarget.skinId);
  }, [onPreviewHero3D, topPreviewTarget]);

  useEffect(() => {
    if (!activeDraftRoomCode) {
      lastSplashRoomRef.current = null;
      setShowVsClashSplash(false);
      return;
    }
    if (lastSplashRoomRef.current !== activeDraftRoomCode) {
      lastSplashRoomRef.current = activeDraftRoomCode;
      setShowVsClashSplash(true);
      const timer = window.setTimeout(() => {
        setShowVsClashSplash(false);
      }, 1850);
      return () => window.clearTimeout(timer);
    }
  }, [activeDraftRoomCode]);

  const playableIds = useMemo(
    () =>
      new Set<FighterId>([
        'luffy',
        ...(profile?.ownedFighters ?? []),
        ...(profile?.weeklyFreeFighters ?? []),
      ]),
    [profile?.ownedFighters, profile?.weeklyFreeFighters]
  );

  const buildPlayRoomLink = (code: string): string => {
    if (typeof window === 'undefined') return `/play?room=${code}`;
    return `${window.location.origin}/play?room=${code}`;
  };

  const handleQuickInviteInRoom = async (
    friend: QuickInviteFriendItem,
    roomCode: string,
    mode: OnlineQueueMode
  ) => {
    let delivered = false;
    if (friend.isOnline) {
      try {
        delivered = (await liveOpsClient.sendRoomInvite(friend.uid, roomCode, mode)).deliveredOnline;
      } catch {
        // Not delivered: the link below still works.
      }
    }
    if (!delivered) {
      try {
        await navigator.clipboard.writeText(buildPlayRoomLink(roomCode));
      } catch {
        // Ignore clipboard errors
      }
    }
    setInvitedFriendMap((prev) => ({ ...prev, [friend.uid]: delivered ? 'INVITED' : 'LINK_COPIED' }));
    window.setTimeout(() => {
      setInvitedFriendMap((prev) => {
        const next = { ...prev };
        delete next[friend.uid];
        return next;
      });
    }, 3500);
    showRoomNotice(
      delivered
        ? isEn ? `Live invite sent to ${friend.username}!` : `Đã gửi lời mời trực tiếp tới ${friend.username}!`
        : isEn
          ? `${friend.username} is busy or offline. Room #${roomCode} link copied, send it to them!`
          : `${friend.username} đang bận hoặc offline. Đã chép link phòng #${roomCode} để bạn gửi!`
    );
  };

  const handleQuickAddFriendInRoom = async () => {
    const q = quickAddInput.trim();
    if (!q) return;
    try {
      const socialClient = liveOpsClient as unknown as {
        addFriendByQuery?: (query: string) => Promise<{ friends?: unknown[]; messageVi?: string }>;
      };
      if (typeof socialClient.addFriendByQuery === 'function') {
        const out = await socialClient.addFriendByQuery(q);
        if (Array.isArray(out.friends) && out.friends.length > 0) {
          const parsed = parseQuickFriendsPayload(out.friends, profile?.uid);
          if (parsed.length > 0) setQuickFriends(parsed);
        } else {
          void fetchRoomFriends(false);
        }
        setQuickAddInput('');
        // the server knows whether this was a request or an accepted friendship
        showRoomNotice(
          out.messageVi
            ? getLocalizedServerNotice(out.messageVi, lang)
            : isEn
              ? `Friend request sent to "${q}".`
              : `Đã gửi lời mời kết bạn tới "${q}".`
        );
        return;
      }

      const res = await fetch('/api/social/friends/add', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          target: q,
          query: q,
          usernameOrCode: q,
          identifier: q,
          username: q,
          referralCode: q.toUpperCase(),
          code: q.toUpperCase(),
        }),
      });
      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          friendshipStatus?: string;
          messageVi?: string;
        };
        setQuickAddInput('');
        const isPending = data.friendshipStatus && data.friendshipStatus !== 'FRIEND';
        showRoomNotice(
          data.messageVi
            ? getLocalizedServerNotice(data.messageVi, lang)
            : isPending
              ? isEn
                ? `Friend request sent to "${q}". Waiting for an answer.`
                : `Đã gửi lời mời kết bạn tới "${q}"! Đang chờ đối phương chấp nhận.`
              : isEn
                ? `You and "${q}" are now friends. You can invite them now.`
                : `Đã kết bạn với "${q}"! Có thể bấm Mời Ngay.`
        );
        void fetchRoomFriends(false);
      } else {
        const errObj = (await res.json().catch(() => ({}))) as { error?: string };
        showRoomNotice(
          errObj.error
            ? getLocalizedServerNotice(errObj.error, lang)
            : isEn
              ? 'Could not add a friend right now.'
              : 'Không thể kết bạn lúc này.'
        );
        setQuickAddInput('');
      }
    } catch (err: unknown) {
      showRoomNotice(
        err instanceof Error
          ? err.message
          : isEn
            ? `No Captain named "${q}" was found.`
            : `Không tìm thấy Thuyền Trưởng "${q}".`
      );
    }
  };

  // ==================== FLOATING INCOMING ROOM INVITE POPUP ====================
  const renderIncomingInvitePopup = () => {
    if (!incomingInvite) return null;
    const inv = incomingInvite;
    const invTier = getBountyTierMeta(calculateBountyRankTier(inv.fromBountyElo));

    return (
      <div
        data-testid="incoming-room-invite-toast"
        className="fixed top-20 right-4 z-[85] w-[calc(100vw-2rem)] max-w-sm pointer-events-auto"
      >
        <div className="relative overflow-hidden rounded-2xl border-2 border-amber-400/90 bg-gradient-to-br from-[#121c36] via-[#1a1333] to-[#0a1020] p-4 text-slate-100 shadow-[0_16px_45px_rgba(0,0,0,0.85)]">
          <div
            className="pointer-events-none absolute -top-12 -right-12 h-32 w-32 rounded-full blur-2xl opacity-35"
            style={{ background: 'radial-gradient(circle, #fbbf24 0%, transparent 70%)' }}
          />
          <div className="relative flex items-start justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/60 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-200">
              <Sparkles className="w-3 h-3 text-amber-300" />
              {isEn ? 'RANKED TEAM INVITE' : 'LỜI MỜI GHÉP ĐỘI ĐẤU HẠNG'}
            </span>
            <button
              type="button"
              onClick={() => setIncomingInvite(null)}
              aria-label={isEn ? 'Close invite' : 'Đóng lời mời'}
              className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="relative mt-3 flex items-center gap-3 min-w-0">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 border-amber-300 bg-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.4)]">
              <CharacterPortrait id={inv.fromFighterId} className="w-full h-full" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-display text-base font-black text-white">
                {inv.fromUsername}
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                <span className="font-bold truncate" style={{ color: invTier.accentHex }}>
                  {invTier.titleVi}
                </span>
                <span className="text-slate-500">·</span>
                <span className="font-mono font-bold text-amber-300">
                  {formatBountyCompact(inv.fromBountyElo)}
                </span>
              </div>
              <div className="mt-1 inline-flex items-center gap-1.5 rounded-md border border-cyan-400/40 bg-cyan-950/60 px-2 py-0.5 text-[10px] font-black text-cyan-200">
                <span>{resolveModeShortBadge(inv.mode)}</span>
                <span>·</span>
                <span className="font-mono text-amber-300">
                  {isEn ? `ROOM #${inv.roomCode}` : `PHÒNG #${inv.roomCode}`}
                </span>
              </div>
            </div>
          </div>

          <div className="relative mt-3.5 grid grid-cols-3 gap-2">
            <button
              type="button"
              data-testid="accept-room-invite-btn"
              onClick={() => {
                const targetCode = inv.roomCode;
                setIncomingInvite(null);
                onJoinRoomByCode(targetCode);
              }}
              className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 hover:brightness-110 px-3 py-2.5 text-xs font-black text-slate-950 shadow-[0_6px_20px_rgba(16,185,129,0.4)] cursor-pointer"
            >
              <Zap className="w-4 h-4 shrink-0" />
              <span className="truncate">{isEn ? 'Accept & Join' : 'Chấp Nhận Vào Phòng'}</span>
            </button>
            <button
              type="button"
              onClick={() => setIncomingInvite(null)}
              className="col-span-1 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-2.5 text-xs font-bold text-slate-300 cursor-pointer"
            >
              {isEn ? 'Dismiss' : 'Bỏ Qua'}
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ==================== STAGE 1: MATCHMAKING QUEUE FLOATING TOP BANNER ====================
  if (rtState.queueStatus) {
    const q = rtState.queueStatus as NonNullable<RealtimeStateSnapshot['queueStatus']> & {
      foundCount?: number;
      requiredCount?: number;
      queueLockRemainingSec?: number;
    };
    const qMode = normalizeOnlineQueueMode(q.mode);
    const isMoba3v3 = qMode === 'RANKED_3V3';
    const foundCount = Math.max(1, q.foundCount ?? 1);
    const requiredCount = q.requiredCount ?? 10;
    const queueLockRemainingSec = Math.max(0, q.queueLockRemainingSec ?? 0);
    const myHero = profile?.showcaseFighterId ?? 'luffy';
    return (
      <>
        {renderIncomingInvitePopup()}
        <div className="fixed top-20 left-1/2 z-40 -translate-x-1/2 pointer-events-auto w-[calc(100vw-2rem)] max-w-xl">
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-amber-400/55 bg-gradient-to-r from-[#090f1f]/95 via-[#131933]/95 to-[#090f1f]/95 px-4 py-3 text-slate-100 shadow-[0_14px_38px_rgba(0,0,0,0.75)]">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border-2 border-amber-400 bg-slate-950">
                <CharacterPortrait id={myHero} className="w-full h-full" />
                <span className="absolute bottom-0.5 right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-slate-950 animate-ping" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-black text-amber-300">
                  <Swords className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{resolveModeLabel(qMode)}</span>
                </div>
                <div className="text-xs text-slate-300 tabular-nums mt-0.5">
                  {isMoba3v3 ? (
                    queueLockRemainingSec > 0 ? (
                      <span className="text-rose-300 font-bold">
                        {isEn
                          ? `Queue locked (${queueLockRemainingSec}s remaining)`
                          : `Đang khóa hàng chờ (${queueLockRemainingSec}s)`}
                      </span>
                    ) : (
                      <>
                        <strong className="text-emerald-300">
                          {isEn
                            ? `Found ${foundCount}/${requiredCount} players`
                            : `Đã tìm thấy ${foundCount}/${requiredCount}`}
                        </strong>
                        {' · '}
                        {isEn ? 'Players first, [BOT]s fill in' : 'Ưu tiên người thật, thiếu có [BOT]'}
                        {' · '}
                        <strong className="text-amber-200">{q.elapsedSec}s</strong>
                      </>
                    )
                  ) : (
                    <>
                      {isEn ? 'Searching matched rivals · ' : 'Đang dò đối thủ tương xứng Truy Nã · '}
                      <strong className="text-amber-200">{q.elapsedSec}s</strong>
                      {(q.estimatedBotBackfillSec ?? 0) > 0
                        ? isEn
                          ? ` · Match ready in ${q.estimatedBotBackfillSec ?? 0}s`
                          : ` · Sẵn sàng ghép sau ${q.estimatedBotBackfillSec ?? 0}s`
                        : isEn
                          ? ' · Match found, opening Draft Arena...'
                          : ' · Đã tìm thấy đối thủ, đang mở Sàn Chọn Tướng...'}
                    </>
                  )}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancelQueue}
              className="rounded-xl border border-rose-400/40 bg-rose-950/60 px-3.5 py-2 text-xs font-bold text-rose-200 hover:bg-rose-900/70 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {isEn ? 'Cancel Queue' : 'Hủy Tìm Trận'}
            </button>
          </div>
        </div>
      </>
    );
  }

  // ==================== STAGE 2: PRIVATE SQUAD ROOM WAITING LOBBY ====================
  if (!suppressPrivateRoomModal && hasActivePrivateRoom && activePrivateRoomCode) {
    const roomCode = activePrivateRoomCode;
    const roomMode: OnlineQueueMode = normalizeOnlineQueueMode(rtState.privateRoom?.mode);
    const hostSummary: PlayerPublicSummary = rtState.privateRoom?.host ?? {
      uid: profile?.uid ?? 'host_p1',
      username: profile?.username ?? 'Thuyền Trưởng Chủ Phòng',
      bountyElo: profile?.bountyElo ?? INITIAL_BOUNTY_ELO,
      rankTier: profile?.rankTier ?? 'ROOKIE',
      wins: profile?.wins ?? 0,
      matchesPlayed: profile?.matchesPlayed ?? 0,
      winStreak: profile?.winStreak ?? 0,
      showcaseFighterId: profile?.showcaseFighterId ?? 'luffy',
      showcaseSkinId: profile?.showcaseSkinId ?? 'skin_default',
      posterFrameId: profile?.posterFrameId ?? 'frame_default',
      isVip: Boolean(profile?.vipActive),
    };

    const roomLink = buildPlayRoomLink(roomCode);
    const ownTeamSlotCount =
      roomMode === 'RANKED_1V1' ? 1 : roomMode === 'TREASURE_RUSH_2V2' ? 2 : roomMode === 'RANKED_3V3' ? 5 : 3;

    const rawParticipantsSource =
      (Array.isArray(extRt.privateRoomParticipants) && extRt.privateRoomParticipants.length > 0
        ? extRt.privateRoomParticipants
        : null) ??
      (rtState.privateRoom &&
      Array.isArray((rtState.privateRoom as unknown as { participants?: unknown[] }).participants)
        ? (rtState.privateRoom as unknown as { participants: unknown[] }).participants
        : null) ??
      (wsRoomParticipants?.roomCode === roomCode ? wsRoomParticipants.list : null);

    const parsedRoomParticipants: NormalizedParticipant[] = rawParticipantsSource
      ? rawParticipantsSource
          .map((item, idx) => normalizeParticipantEntry(item, idx, rankedQueueOf(roomMode)))
          .filter((x): x is NormalizedParticipant => x !== null)
      : [
          {
            slot: 1,
            team: 1,
            uid: hostSummary.uid,
            username: hostSummary.username,
            bountyElo: hostSummary.bountyElo,
            rankTier: hostSummary.rankTier,
            rankedRp: readRankedRp(hostSummary.rankedRp ?? (hostSummary.uid === profile?.uid ? profile?.rankedRp : null), rankedQueueOf(roomMode)),
            topPlace: readTopPlace(hostSummary.topRank ?? (hostSummary.uid === profile?.uid ? profile?.topRank : null)),
            wins: hostSummary.wins,
            isVip: hostSummary.isVip,
            isBot: false,
            fighterId: hostSummary.showcaseFighterId,
            squadIds: profile?.equippedSquadIds ?? [
              hostSummary.showcaseFighterId,
              'zoro',
              'sanji',
            ],
            skinId: hostSummary.showcaseSkinId,
            locked: true,
          },
        ];

    const ownTeamParticipants: NormalizedParticipant[] = parsedRoomParticipants.filter((p) =>
      roomMode === 'COOP_BOSS_RAID' ? true : p.team === 1
    );

    const copyLink = async () => {
      try {
        await navigator.clipboard.writeText(roomLink);
        setCopiedRoom(true);
        window.setTimeout(() => setCopiedRoom(false), 2200);
        showRoomNotice(
          isEn
            ? `Room #${roomCode} link copied. Send it to your friends!`
            : `Đã sao chép link phòng #${roomCode}! Gửi ngay qua Zalo/Messenger/Discord.`
        );
      } catch {
        // Ignore clipboard restrictions
      }
    };

    const startPrivateMatchNow = () => {
      liveOpsClient.sendWs({
        type: 'start_private_room_match',
        roomCode,
      } as never);
    };

    const displayedQuickFriends = quickFriends.filter((f) => {
      if (quickFilter === 'ONLINE') return f.isOnline;
      if (quickFilter === 'OFFLINE') return !f.isOnline;
      return true;
    });

    // Minimized Floating Bar so host can freely inspect heroes / Ranked screen without closing room
    if (isRoomMinimized) {
      return (
        <>
          {renderIncomingInvitePopup()}
          <div className="fixed top-20 left-1/2 z-40 -translate-x-1/2 pointer-events-auto w-[calc(100vw-2rem)] max-w-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/70 bg-[#0b1224]/95 px-4 py-2.5 text-slate-100 shadow-2xl">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="rounded-lg bg-emerald-500/20 border border-emerald-400/50 px-2 py-0.5 font-mono text-xs font-black text-emerald-300">
                  #{roomCode}
                </span>
                <span className="text-xs font-bold text-white truncate">
                  {isEn ? 'Squad Room' : 'Sảnh Phòng Đấu Đội'} · {resolveModeShortBadge(roomMode)} (
                  {Math.min(ownTeamParticipants.length, ownTeamSlotCount)}/{ownTeamSlotCount})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 max-w-full shrink-0">
                <TeamVoiceChatWidget
                  variant="compact"
                  roomCodeOverride={roomCode}
                  forceShow
                />
                <button
                  type="button"
                  onClick={() => setIsRoomMinimized(false)}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-400 hover:bg-amber-300 px-3 py-1.5 text-xs font-black text-stone-950 cursor-pointer"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Expand Room' : 'Mở Sảnh Phòng'}</span>
                </button>
                <button
                  type="button"
                  onClick={startPrivateMatchNow}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-3 py-1.5 text-xs font-black text-slate-950 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Start' : 'Bắt Đầu'}</span>
                </button>
              </div>
            </div>
          </div>
        </>
      );
    }

    return (
      <>
        {renderIncomingInvitePopup()}
        <div
          data-testid="private-squad-room-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 pointer-events-auto"
        >
          <div className="w-full max-w-5xl max-h-[92vh] overflow-y-auto min-w-0 rounded-2xl border border-amber-400/55 bg-gradient-to-b from-[#0d1529] via-[#091020] to-[#060a14] p-4 sm:p-6 text-slate-100 shadow-[0_24px_70px_rgba(0,0,0,0.88)] flex flex-col gap-4">
            {/* Top Room Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10 min-w-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 border border-amber-400/50 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-300">
                    <Users className="w-3 h-3" />
                    {resolveModeLabel(roomMode)}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 px-2.5 py-0.5 font-mono text-xs font-black text-emerald-300">
                    {isEn ? `ROOM: #${roomCode}` : `MÃ PHÒNG: #${roomCode}`}
                  </span>
                </div>
                <h2 className="mt-1.5 font-display text-xl sm:text-2xl font-black text-white uppercase tracking-wide flex items-center gap-2">
                  <Anchor className="w-5 h-5 text-amber-300 shrink-0" />
                  <span>
                    {isEn
                      ? 'SQUAD ROOM LOBBY & INVITE ALLIES'
                      : 'SẢNH PHÒNG ĐẤU ĐỘI & MỜI CHIẾN HỮU'}
                  </span>
                </h2>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsRoomMinimized(true)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 hover:border-cyan-400 px-3 py-2 text-xs font-bold text-slate-200 cursor-pointer"
                >
                  <ChevronUp className="w-3.5 h-3.5 text-cyan-300" />
                  <span>{isEn ? 'Minimize' : 'Thu Nhỏ'}</span>
                </button>
                <button
                  type="button"
                  onClick={onLeavePrivateRoom}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-950/50 hover:bg-rose-900/60 px-3.5 py-2 text-xs font-bold text-rose-200 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Leave Room' : 'Đóng Phòng'}</span>
                </button>
              </div>
            </div>

            {roomToast && (
              <div className="rounded-xl border border-emerald-400/60 bg-emerald-950/60 px-3.5 py-2 text-xs font-bold text-emerald-200 flex items-center justify-between gap-2">
                <span>{roomToast}</span>
                <button
                  type="button"
                  onClick={() => setRoomToast(null)}
                  className="text-[11px] underline cursor-pointer shrink-0"
                >
                  Đóng
                </button>
              </div>
            )}

            {/* 1-Click Share Room Link Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-amber-400/35 bg-[#10192e] p-3 min-w-0">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold text-slate-300">
                  {isEn
                    ? '1-Click Direct Room Invite Link (Discord / Messenger / Zalo):'
                    : 'Link vào thẳng phòng 1 chạm (Zalo / Messenger / Discord):'}
                </div>
                <div className="truncate font-mono text-xs font-bold text-amber-300 mt-0.5">
                  {roomLink}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void copyLink()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-2 text-xs font-black text-stone-950 shadow cursor-pointer whitespace-nowrap shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>
                  {copiedRoom
                    ? isEn
                      ? 'Copied Link!'
                      : 'Đã Sao Chép Link!'
                    : isEn
                      ? 'Copy Room Link'
                      : 'Sao Chép Link Phòng'}
                </span>
              </button>
            </div>

            {/* Live Squad Voice Comms Bar inside Private Squad Room */}
            <TeamVoiceChatWidget
              variant="lobby"
              roomCodeOverride={roomCode}
              forceShow
            />

            {/* Main 2-Column Split: Own-Team Slots ONLY (Left 7 Cols) + Rules / Teammate Quick Invite (Right 5 Cols) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-w-0">
              {/* Own-Team Slots ONLY (NEVER opponent slots) */}
              <div className="lg:col-span-7 min-w-0 flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-[#080d1b] p-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-black uppercase tracking-wider text-cyan-200">
                      {roomMode === 'RANKED_1V1'
                        ? isEn
                          ? 'YOUR TEAM (1/1 SEAT · SOLO 1V1)'
                          : 'ĐỘI CỦA BẠN (1/1 GHẾ · ĐẤU ĐƠN 1V1)'
                        : isEn
                          ? `YOUR TEAM (${Math.min(ownTeamParticipants.length, ownTeamSlotCount)}/${ownTeamSlotCount} ALLIES)`
                          : `ĐỘI CỦA BẠN (${Math.min(ownTeamParticipants.length, ownTeamSlotCount)}/${ownTeamSlotCount} ĐỒNG ĐỘI)`}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {roomMode === 'RANKED_1V1'
                        ? isEn
                          ? 'Opponent auto-matched upon launch'
                          : 'Đối thủ sẽ tự ghép khi vào trận'
                        : roomMode === 'RANKED_3V3'
                          ? isEn
                            ? 'Players first, [BOT]s take the seats left'
                            : 'Ưu tiên người thật, ghế trống có [BOT] vào thay'
                          : isEn
                            ? 'AI backfill fills empty slots on launch'
                            : 'Tự động lấp đầy đồng đội AI nếu thiếu người khi Bắt Đầu'}
                    </span>
                  </div>

                  {roomMode === 'RANKED_1V1' && (
                    <div className="mb-3 rounded-xl border border-amber-400/45 bg-amber-500/10 px-3 py-2 text-[11px] font-bold text-amber-200">
                      Đấu Hạng Đơn — Không mời đối thủ vào phòng; hệ thống tự ghép đối thủ xứng tầm khi vào trận.
                    </div>
                  )}

                  <div
                    className={`grid gap-3 ${
                      ownTeamSlotCount === 1
                        ? 'grid-cols-1'
                        : ownTeamSlotCount === 2
                          ? 'grid-cols-1 sm:grid-cols-2'
                          : 'grid-cols-1 sm:grid-cols-3'
                    }`}
                  >
                    {Array.from({ length: ownTeamSlotCount }).map((_, idx) => {
                      const slotNumber = idx + 1;
                      const occupant = ownTeamParticipants[idx] ?? null;

                      const slotRoleLabel =
                        roomMode === 'COOP_BOSS_RAID'
                          ? isEn
                            ? `YOUR TEAM · CO-OP #${slotNumber}`
                            : `ĐỘI CỦA BẠN · CO-OP #${slotNumber}`
                          : roomMode === 'RANKED_1V1'
                            ? isEn
                              ? 'YOUR TEAM · SOLO 1V1'
                              : 'ĐỘI CỦA BẠN · ĐẤU ĐƠN 1V1'
                            : isEn
                              ? `YOUR TEAM · ALLY #${slotNumber}`
                              : `ĐỘI CỦA BẠN · ĐỒNG ĐỘI #${slotNumber}`;

                      if (occupant) {
                        const rMeta = getBountyTierMeta(occupant.rankTier);
                        const fMeta =
                          FIGHTER_CATALOG[occupant.fighterId] ?? FIGHTER_CATALOG.luffy;
                        const isHost = slotNumber === 1 || occupant.uid === hostSummary.uid;

                        return (
                          <div
                            key={`room_slot_${slotNumber}`}
                            className="min-w-0 rounded-xl border-2 border-cyan-400/65 bg-gradient-to-br from-cyan-950/45 via-[#0e172c] to-[#091020] p-3.5 transition-all"
                          >
                            <div className="flex items-center justify-between gap-1 text-[10px] font-black uppercase tracking-wider">
                              <span className="text-cyan-300">{slotRoleLabel}</span>
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 px-2 py-0.5 text-[9px] text-emerald-200">
                                {isHost ? (
                                  <>
                                    <Crown className="w-2.5 h-2.5 text-amber-300" />
                                    <span>CHỦ PHÒNG</span>
                                  </>
                                ) : (
                                  <>
                                    <Check className="w-2.5 h-2.5 text-emerald-300" />
                                    <span>ĐÃ VÀO</span>
                                  </>
                                )}
                              </span>
                            </div>

                            <div className="mt-2.5 flex items-center gap-3 min-w-0">
                              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 border-amber-300 bg-slate-950">
                                <CharacterPortrait
                                  id={occupant.fighterId}
                                  className="w-full h-full"
                                />
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="truncate font-display text-sm font-black text-white">
                                    <PlayerTag name={occupant.username} />
                                  </span>
                                  {occupant.isVip && (
                                    <span className="inline-flex items-center gap-0.5 text-[9px] font-black text-amber-300 shrink-0">
                                      <Crown className="w-2.5 h-2.5" />
                                      VIP
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] font-bold truncate" style={{ color: rMeta.accentHex }}>
                                  {rMeta.titleVi} · {formatBountyCompact(occupant.bountyElo)}
                                </div>
                                <div className="mt-0.5 text-[11px] font-semibold text-amber-200 truncate">
                                  {fMeta.commercialName} · Hạng {fMeta.tier}
                                </div>
                              </div>

                              {occupant.rankedRp !== null && (
                                <RankEmblem rp={occupant.rankedRp} topPlace={occupant.topPlace} size="sm" showLabel isEn={isEn} />
                              )}
                            </div>
                          </div>
                        );
                      }

                      return (
                        <button
                          key={`room_slot_empty_${slotNumber}`}
                          type="button"
                          onClick={() => {
                            setQuickFilter('ONLINE');
                            void copyLink();
                          }}
                          className="min-w-0 rounded-xl border-2 border-dashed border-cyan-500/35 bg-[#0a1224]/70 hover:border-cyan-300/75 hover:bg-cyan-950/25 p-3.5 text-left flex flex-col justify-between gap-2 transition-all cursor-pointer"
                        >
                          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider">
                            <span className="text-cyan-300/80">{slotRoleLabel}</span>
                            <span className="text-slate-400">ĐANG CHỜ...</span>
                          </div>

                          <div className="flex items-center gap-3 py-1.5">
                            <div className="h-14 w-14 rounded-xl border border-white/15 bg-slate-900/90 flex items-center justify-center text-amber-300 font-display text-xl font-black shrink-0">
                              +
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-xs text-white">
                                + Mời Chiến Hữu Vào Đội
                              </div>
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                Bấm <strong className="text-emerald-300">Mời Ngay</strong> bên
                                phải hoặc chép link gửi đồng đội!
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Instant Launch Private Room Match / Bot Backfill CTA */}
                <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="text-[11px] text-slate-300">
                    {roomMode === 'RANKED_1V1'
                      ? isEn
                        ? 'Press Start to match an opponent & enter Hero + Flagship Draft!'
                        : 'Bấm Bắt Đầu để ghép đối thủ & vào Sàn Chọn Tướng + Chọn Chiến Hạm!'
                      : roomMode === 'RANKED_3V3'
                        ? isEn
                          ? 'Enter the 5v5 queue as a party — 1-2-2-2-2-1 Ban/Pick on Grand Line Rift!'
                          : 'Vào hàng chờ 5v5 theo tổ đội — Cấm/Chọn 1-2-2-2-2-1 trên Grand Line Rift!'
                        : isEn
                          ? 'Ready to fight? Missing seats auto-fill when starting!'
                          : 'Đủ đồng đội hoặc muốn đánh ngay? Hệ thống tự động bù đồng đội & ghép đối thủ khi Bắt Đầu!'}
                  </div>
                  <button
                    type="button"
                    data-testid="start-private-room-match-btn"
                    onClick={startPrivateMatchNow}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 px-5 py-3 font-display text-xs sm:text-sm font-black uppercase tracking-wider text-stone-950 shadow-[0_8px_28px_rgba(245,158,11,0.45)] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Swords className="w-4 h-4 shrink-0" />
                    <span>
                      {roomMode === 'RANKED_1V1'
                        ? isEn
                          ? 'FIND OPPONENT NOW'
                          : 'BẮT ĐẦU TÌM ĐỐI THỦ NGAY'
                        : roomMode === 'RANKED_3V3'
                          ? isEn
                            ? 'FIND 10-PLAYER MOBA MATCH'
                            : 'TÌM TRẬN 5V5'
                          : isEn
                            ? 'START MATCH / SMART BOT FILL'
                            : 'BẮT ĐẦU TRẬN / BÙ BOT THÔNG MINH NGAY'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Right Column: Solo Queue Rules (1v1) OR Teammate Quick-Invite List (Team Modes) */}
              <div className="lg:col-span-5 min-w-0 flex flex-col gap-3 rounded-2xl border border-cyan-400/30 bg-[#080d1b] p-4">
                {roomMode === 'RANKED_1V1' ? (
                  <div className="flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-2.5">
                      <div className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                        <Trophy className="w-4 h-4 text-amber-300" />
                        <span>Quy Tắc Đấu Đơn 1vs1 Hạng</span>
                      </div>
                      <div className="rounded-xl border border-amber-400/35 bg-[#0c1428] p-3 space-y-1.5 text-xs text-slate-200">
                        <p>• Thắng 3 trận = +1 Sao ★ (+2 Ấn Chiến Công / trận).</p>
                        <p>• Đủ 6★ để thăng bậc trên Dãy 6 Đại Bậc Đại Hải Trình.</p>
                        <p>• Chuẩn Thi Đấu Công Bằng 1,100 HP · BO3 + Shop Chiến Thuật.</p>
                        <p className="text-cyan-200 font-semibold">
                          • Chọn Chiến Hạm sẽ mở ngay sau bước Khóa Tướng (60s).
                        </p>
                      </div>
                    </div>
                    <div className="rounded-xl border border-emerald-400/45 bg-emerald-950/35 px-3 py-2 text-xs font-bold text-emerald-200 text-center">
                      1/1 Ghế Sẵn Sàng · Không mời đối thủ vào phòng 1vs1
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-black uppercase tracking-wider text-amber-300">
                        {isEn ? 'Invite Allies (Online & Offline)' : 'Mời Chiến Hữu Vào Đội (Online & Offline)'}
                      </div>
                      <button
                        type="button"
                        onClick={() => void fetchRoomFriends(true)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-bold text-cyan-200 hover:border-cyan-400 cursor-pointer"
                      >
                        <RefreshCw
                          className={`w-3 h-3 ${loadingQuickFriends ? 'animate-spin' : ''}`}
                        />
                        <span>{isEn ? 'Refresh' : 'Làm mới'}</span>
                      </button>
                    </div>

                    {/* Filter Tabs inside Room Modal */}
                    <div className="flex items-center gap-1.5">
                      {(
                        [
                          { id: 'ALL' as const, label: `Tất Cả (${quickFriends.length})` },
                          {
                            id: 'ONLINE' as const,
                            label: `Online (${quickFriends.filter((x) => x.isOnline).length})`,
                          },
                          {
                            id: 'OFFLINE' as const,
                            label: `Offline (${quickFriends.filter((x) => !x.isOnline).length})`,
                          },
                        ] as const
                      ).map((tItem) => (
                        <button
                          key={tItem.id}
                          type="button"
                          onClick={() => setQuickFilter(tItem.id)}
                          className={`flex-1 rounded-lg border py-1.5 px-2 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                            quickFilter === tItem.id
                              ? 'border-cyan-300 bg-cyan-500/20 text-cyan-100'
                              : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
                          }`}
                        >
                          {tItem.label}
                        </button>
                      ))}
                    </div>

                    {/* Quick Add Friend inside Room Modal */}
                    <div className="flex items-center gap-1.5 min-w-0">
                      <input
                        type="text"
                        value={quickAddInput}
                        onChange={(e) => setQuickAddInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleQuickAddFriendInRoom();
                          }
                        }}
                        placeholder="Kết bạn nhanh (Tên / Mã Hạm Đội)..."
                        className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => void handleQuickAddFriendInRoom()}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-2.5 py-1.5 text-xs font-black text-slate-950 cursor-pointer shrink-0"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Thêm</span>
                      </button>
                    </div>

                    {/* Scrollable Friends List */}
                    <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1 min-w-0">
                      {displayedQuickFriends.length === 0 && (
                        <div className="rounded-xl border border-slate-800 bg-[#0c1428] p-4 text-center text-xs text-slate-400">
                          {isEn
                            ? 'Nobody here yet. Add a friend above or send them the room link!'
                            : 'Chưa có ai trong mục này. Kết bạn ở ô phía trên hoặc gửi link phòng cho bạn bè nhé!'}
                        </div>
                      )}
                      {displayedQuickFriends.map((f) => {
                        const st = invitedFriendMap[f.uid];
                        return (
                          <div
                            key={f.uid}
                            className="min-w-0 rounded-xl border border-slate-800 bg-[#0c1428] p-2.5 flex items-center justify-between gap-2.5"
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-white/15 bg-slate-950">
                                <CharacterPortrait id={f.fighterId} className="w-full h-full" />
                                <span
                                  className={`absolute bottom-0.5 right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-slate-950 ${
                                    f.isOnline ? 'bg-emerald-400' : 'bg-slate-500'
                                  }`}
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-xs font-bold text-white">
                                  {f.username}
                                </div>
                                <div className="flex min-w-0 items-center gap-1.5 text-[10px] text-amber-300 font-mono">
                                  {f.rankedRp !== null && (
                                    <RankName rp={f.rankedRp} topPlace={f.topPlace} isEn={isEn} px={11} align="left" className="shrink-0" />
                                  )}
                                  <span className="truncate">{formatBountyCompact(f.bountyElo)}</span>
                                </div>
                                <div
                                  className={`truncate text-[10px] font-semibold ${
                                    f.isOnline ? 'text-emerald-300' : 'text-slate-400'
                                  }`}
                                >
                                  {getLocalizedServerNotice(f.statusLabel, lang)}
                                </div>
                              </div>
                            </div>

                            {st === 'INVITED' ? (
                              <span className="rounded-lg border border-emerald-400 bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-black text-emerald-200 whitespace-nowrap shrink-0">
                                ✓ Đã mời!
                              </span>
                            ) : st === 'LINK_COPIED' ? (
                              <span className="rounded-lg border border-amber-400 bg-amber-500/20 px-2.5 py-1.5 text-[11px] font-black text-amber-200 whitespace-nowrap shrink-0">
                                ✓ Đã chép!
                              </span>
                            ) : f.isOnline ? (
                              <button
                                type="button"
                                onClick={() => void handleQuickInviteInRoom(f, roomCode, roomMode)}
                                className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 hover:brightness-110 px-2.5 py-1.5 text-[11px] font-black text-slate-950 cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <Send className="w-3 h-3" />
                                <span>Mời Ngay</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void handleQuickInviteInRoom(f, roomCode, roomMode)}
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/25 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <Link2 className="w-3 h-3" />
                                <span>Chép Link</span>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Compact 1-Line Ship Draft Notice (Ship selection occurs inside Stage 3 after Hero Pick) */}
            <div className="rounded-xl border border-cyan-400/35 bg-[#071124] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-cyan-100">
              <span className="inline-flex items-center gap-2 font-semibold">
                <Anchor className="w-4 h-4 text-amber-300 shrink-0" />
                <span>
                  Chọn &amp; thảo luận Chiến Hạm sẽ diễn ra ngay sau bước Khóa Tướng (60s) khi vào trận!
                </span>
              </span>
            </div>
          </div>
        </div>
      </>
    );
  }

  // ==================== STAGE 3: CINEMATIC VS CLASH + MULTI-PLAYER AVATAR DRAFT ====================
  if (
    rtState.draftState?.mapDuel &&
    (rtState.draftState.draftStage === 'MAP_RPS' || rtState.draftState.draftStage === 'MAP_PICK')
  ) {
    return (
      <MapDuelOverlay
        lang={isEn ? 'en' : 'vi'}
        draft={rtState.draftState}
        duel={rtState.draftState.mapDuel}
        localUid={profile?.uid ?? ''}
        onThrow={(hand) => liveOpsClient.sendWs({ type: 'draft_rps', hand })}
        onPickMap={(mapTheme) => liveOpsClient.sendWs({ type: 'draft_map_pick', mapTheme })}
        onLane={(lane) => liveOpsClient.sendDraftSetup({ lane })}
        onCue={onDuelCue}
      />
    );
  }

  if (activeDraftRaw) {
    const rawPlayers = Array.isArray(activeDraftRaw.players)
      ? activeDraftRaw.players
      : Array.isArray((activeDraftRaw as { participants?: unknown[] }).participants)
        ? (activeDraftRaw as { participants: unknown[] }).participants
        : [];

    const allParticipants: NormalizedParticipant[] = rawPlayers
      .map((p, idx) => normalizeParticipantEntry(p, idx, rankedQueueOf(normalizeOnlineQueueMode(activeDraftRaw.mode))))
      .filter((x): x is NormalizedParticipant => x !== null);

    const myUid = profile?.uid ?? '';
    const myEntry = allParticipants.find((p) => p.uid === myUid) ?? allParticipants[0];
    const myTeam: 1 | 2 = myEntry?.team ?? 1;
    const selectedFighter: FighterId = myEntry?.fighterId ?? 'luffy';
    const selectedSkin = myEntry?.skinId ?? 'skin_default';
    const isLocked = Boolean(myEntry?.locked);

    const draftMode: OnlineQueueMode = normalizeOnlineQueueMode(activeDraftRaw.mode);
    const isMoba3v3 = draftMode === 'RANKED_3V3';
    const isSoloRelay1v1 = draftMode === 'RANKED_1V1';
    const isTeamRelay1v1 = draftMode === 'RANKED_1V1_TEAM_RELAY';
    const isBanPickStage = isMoba3v3 && (activeDraftStage === 'BAN_PICK' || activeDraftStage === 'HERO_PICK');
    const banPickPhase: 'BAN' | 'PICK' = activeDraftRaw.banPickPhase === 'BAN' ? 'BAN' : 'PICK';
    const activeTurnIndex =
      typeof activeDraftRaw.activeTurnIndex === 'number' ? activeDraftRaw.activeTurnIndex : 0;
    const activeTurnSlots: MatchSlot[] = Array.isArray(activeDraftRaw.activeTurnSlots)
      ? activeDraftRaw.activeTurnSlots
      : [];
    const activeTurnTeam: 1 | 2 = activeDraftRaw.activeTurnTeam === 2 ? 2 : 1;
    const bannedFighterIds: FighterId[] = Array.isArray(activeDraftRaw.bannedFighterIds)
      ? activeDraftRaw.bannedFighterIds
      : [];
    const banHistory = Array.isArray(activeDraftRaw.banHistory) ? activeDraftRaw.banHistory : [];
    const mySlot = (myEntry?.slot ?? 1) as MatchSlot;
    const isMyBanPickTurn = isBanPickStage
      ? activeTurnSlots.length === 0 || activeTurnSlots.includes(mySlot)
      : true;
    const nextPick = MOBA_DRAFT_TURNS.findIndex((step, i) =>
      i >= activeTurnIndex && step.phase === 'PICK' && step.slots.includes(mySlot)
    );
    const draftRoomCode = String(activeDraftRaw.roomCode ?? 'GRAND');
    const draftStage: DraftStageId = activeDraftStage;
    const secondsRemaining =
      draftStage === 'SHIP_DRAFT'
        ? Math.max(
            0,
            Number(activeDraftRaw.shipDraftSecondsRemaining ?? activeDraftRaw.secondsRemaining ?? 60) ||
              0
          )
        : isBanPickStage
          ? Math.max(
              0,
              Number(activeDraftRaw.turnSecondsRemaining ?? activeDraftRaw.secondsRemaining ?? 15) || 0
            )
          : Math.max(0, Number(activeDraftRaw.secondsRemaining ?? 60) || 0);

    const myTeamShipLocked =
      Boolean(myTeam === 1 ? activeDraftRaw.team1ShipLocked : activeDraftRaw.team2ShipLocked) ||
      localShipLockSent;
    const oppTeamShipLocked = Boolean(
      myTeam === 1 ? activeDraftRaw.team2ShipLocked : activeDraftRaw.team1ShipLocked
    );
    const myTeamShipRandomized = Boolean(
      myTeam === 1 ? activeDraftRaw.team1ShipRandomized : activeDraftRaw.team2ShipRandomized
    );
    const oppTeamShipRandomized = Boolean(
      myTeam === 1 ? activeDraftRaw.team2ShipRandomized : activeDraftRaw.team1ShipRandomized
    );

    const handleLockDraftShip = () => {
      if (myTeamShipLocked) return;
      setLocalShipLockSent(true);
      const safeId = isValidShipId(chosenDraftShipId)
        ? chosenDraftShipId
        : DEFAULT_STARTER_SHIP_ID;
      const clientShipBridge = liveOpsClient as unknown as {
        lockRoomShip?: (shipId?: string) => void;
        voteRoomShip?: (shipId: string) => void;
      };
      if (typeof clientShipBridge.lockRoomShip === 'function') {
        clientShipBridge.lockRoomShip(safeId);
      } else {
        clientShipBridge.voteRoomShip?.(safeId);
      }
    };

    const allyTeamPlayers = isMoba3v3
      ? [...allParticipants].filter((p) => p.team === 1).sort((a, b) => a.slot - b.slot)
      : allParticipants.filter((p) => p.team === myTeam);
    const rawEnemyPlayers = isMoba3v3
      ? [...allParticipants].filter((p) => p.team === 2).sort((a, b) => a.slot - b.slot)
      : allParticipants.filter((p) => p.team !== myTeam);

    const sameTeamLockedFighterIds: FighterId[] =
      isMoba3v3 || isTeamRelay1v1
        ? allParticipants
            .filter((p) => p.team === myTeam && p.slot !== mySlot && (isTeamRelay1v1 || p.locked))
            .map((p) => p.fighterId)
        : [];

    const handleSendDraftBan = (fid: FighterId) => {
      const clientWithBan = liveOpsClient as typeof liveOpsClient & {
        sendDraftBan?: (fighterId: FighterId) => void;
      };
      if (typeof clientWithBan.sendDraftBan === 'function') {
        clientWithBan.sendDraftBan(fid);
      } else {
        liveOpsClient.sendWs({ type: 'draft_ban', fighterId: fid });
      }
      setSelectedBanTarget(null);
    };

    // For Co-op Boss Raid (where all human/bot raiders share Team 1), showcase the Yonko Raid Boss on the VS Rival wing!
    const rivalShowcasePlayers: NormalizedParticipant[] =
      rawEnemyPlayers.length > 0
        ? rawEnemyPlayers
        : [
            {
              slot: 99,
              team: myTeam === 1 ? 2 : 1,
              uid: 'raid_boss_kaido',
              username: 'TỨ HOÀNG KAIDO · RAID BOSS',
              bountyElo: 4_611_100_000,
              rankTier: 'PIRATE_KING',
              rankedRp: null,
              topPlace: null,
              wins: 999,
              isVip: true,
              isBot: true,
              fighterId: 'kaido',
              squadIds: ['kaido', 'bigmom_soul', 'loki_elbaf'],
              skinId: 'skin_default',
              locked: true,
            },
          ];

    const matchesDraftFilter = (fid: FighterId): boolean => {
      const entry = FIGHTER_CATALOG[fid];
      if (!entry) return false;
      if (draftSearch.trim()) {
        const q = draftSearch.trim().toLowerCase();
        const locName = getLocalizedFighterName(fid, lang).toLowerCase();
        if (
          !entry.commercialName.toLowerCase().includes(q) &&
          !locName.includes(q) &&
          !fid.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      if (draftRoleFilter !== 'ALL' && getHeroRole(fid) !== draftRoleFilter) return false;
      if (draftTierFilter === 'UNLOCKED') return playableIds.has(fid);
      if (draftTierFilter === 'TOP_SSS') return entry.tier === 'SSS+' || entry.tier === 'SSS';
      if (draftTierFilter === 'HIGH_SS_S') return entry.tier === 'SS' || entry.tier === 'S';
      if (draftTierFilter === 'MID_A_C')
        return entry.tier === 'A' || entry.tier === 'B' || entry.tier === 'C';
      return true;
    };

    const tierOrder: Record<ExcitementTier, number> = {
      'SSS+': 6, SSS: 5, SS: 4, S: 3, A: 2, B: 1, C: 0,
    };
    // Heroes that can be picked come first (a new player owns only a few); any hero can be banned.
    const ownFirst = !(isBanPickStage && banPickPhase === 'BAN');
    const filteredFighterIds = ALL_FIGHTER_IDS.filter(matchesDraftFilter).sort(
      (a, b) =>
        (ownFirst ? Number(playableIds.has(b)) - Number(playableIds.has(a)) : 0) ||
        tierOrder[FIGHTER_CATALOG[b].tier] - tierOrder[FIGHTER_CATALOG[a].tier]
    );

    if (isBanPickStage && wide && myEntry) {
      const shownHero = banPickPhase === 'BAN' && selectedBanTarget ? selectedBanTarget : selectedFighter;
      const skins = getSkinsForFighter(shownHero).filter(
        (sk) => sk.id === 'skin_default' || Boolean(profile?.ownedSkins.includes(sk.id))
      );
      prefetchSkinModels(skins.map((sk) => sk.id)); // idempotent, deduped
      const skinId = skins.some((sk) => sk.id === selectedSkin) ? selectedSkin : 'skin_default';
      return (
        <>
          {renderIncomingInvitePopup()}
          <DraftHall
            isEn={isEn}
            phase={banPickPhase}
            turnIndex={activeTurnIndex}
            turnSlots={activeTurnSlots}
            turnTeam={activeTurnTeam}
            seconds={secondsRemaining}
            blue={allyTeamPlayers}
            red={rawEnemyPlayers}
            me={myEntry}
            bans={banHistory}
            banned={bannedFighterIds}
            mates={sameTeamLockedFighterIds}
            myTurn={isMyBanPickTurn}
            nextPick={nextPick}
            mapTheme={rtState.draftState?.mobaMapTheme}
            heroes={filteredFighterIds}
            playable={playableIds}
            weeklyFree={profile?.weeklyFreeFighters ?? []}
            ownedHeroes={profile?.ownedFighters ?? []}
            search={draftSearch}
            onSearch={setDraftSearch}
            role={draftRoleFilter}
            onRole={setDraftRoleFilter}
            mineOnly={draftTierFilter === 'UNLOCKED'}
            onMineOnly={(on) => setDraftTierFilter(on ? 'UNLOCKED' : 'ALL')}
            shownHero={shownHero}
            skins={skins}
            skinId={skinId}
            onSkinHover={(id) => prefetchSkinModels([id], true)}
            onSkin={(id) => {
              prefetchSkinModels([id], true);
              onPreviewHero3D?.(selectedFighter, id);
              onSelectDraft({ fighterId: selectedFighter, skinId: id, locked: false });
            }}
            banTarget={selectedBanTarget}
            onBanTarget={setSelectedBanTarget}
            onBan={() => { if (selectedBanTarget) handleSendDraftBan(selectedBanTarget); }}
            onPick={(hero) => {
              const worn = profile?.loadouts[hero]?.equippedSkinId ?? 'skin_default';
              const has = getSkinsForFighter(hero).some((sk) => sk.id === worn && (sk.id === 'skin_default' || Boolean(profile?.ownedSkins.includes(sk.id))));
              onSelectDraft({ fighterId: hero, skinId: has ? worn : 'skin_default', locked: false });
            }}
            spellId={effectiveSummonerSpellId}
            onSpell={setActiveSummonerChoice}
            petId={effectivePetId}
            petLevels={profile?.petLevels}
            ownedPets={new Set<string>(profile?.ownedPets ?? (profile?.equippedPetId ? [profile.equippedPetId] : []))}
            onPet={setActivePetChoice}
            onLane={(lane) => liveOpsClient.sendDraftSetup({ lane })}
            onLeave={onLeavePrivateRoom}
            onRotate={onRotateModel}
            onZoom={onZoomModel}
            onResetZoom={onResetZoom}
            onStageArea={onStageArea}
            onLookAt={(hero, skin) => onPreviewHero3D?.(hero, skin)}
            voice={<TeamVoiceChatWidget variant="compact" roomCodeOverride={draftRoomCode} forceShow />}
          />
        </>
      );
    }

    const renderParticipantVsCard = (p: NormalizedParticipant, isAlly: boolean, largeSplash = false) => {
      const fMeta = FIGHTER_CATALOG[p.fighterId] ?? FIGHTER_CATALOG.luffy;
      const localizedHeroName = getLocalizedFighterName(p.fighterId, lang);
      const rMeta = getBountyTierMeta(p.rankTier);
      const isMe = Boolean(myUid && p.uid === myUid);
      const isRaidBoss = p.uid === 'raid_boss_kaido';
      const isTurnActive =
        isBanPickStage && !p.locked && activeTurnSlots.includes(p.slot as MatchSlot);

      return (
        <div
          key={`${p.slot}_${p.uid}`}
          data-testid={`draft-participant-card-${p.slot}`}
          className={`relative min-w-0 overflow-hidden rounded-2xl border-2 transition-all ${
            largeSplash ? 'p-3.5 sm:p-4' : 'p-2.5 sm:p-3'
          } ${
            isTurnActive
              ? 'border-amber-300 ring-2 ring-amber-400/75 bg-gradient-to-r from-[#221a09] via-[#131d36] to-[#0a1224] shadow-[0_0_26px_rgba(251,191,36,0.35)]'
              : isAlly
                ? p.locked
                  ? 'border-emerald-400/90 bg-gradient-to-r from-[#092229] via-[#0c1b33] to-[#0b1324] shadow-[0_0_24px_rgba(16,185,129,0.28)]'
                  : 'border-cyan-400/75 bg-gradient-to-r from-[#0b1d35] via-[#0e172a] to-[#171429] shadow-[0_0_20px_rgba(34,211,238,0.2)]'
                : p.locked
                  ? 'border-rose-400/90 bg-gradient-to-r from-[#2b0f1e] via-[#1f1029] to-[#120b1c] shadow-[0_0_24px_rgba(244,63,94,0.28)]'
                  : 'border-fuchsia-400/70 bg-gradient-to-r from-[#241028] via-[#190e24] to-[#110a1a]'
          }`}
        >
          {/* Top Identity & Lock Status Strip */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-black uppercase tracking-wider mb-2">
            <div className="flex flex-wrap items-center gap-1 min-w-0">
              <span className={`inline-flex items-center gap-1 ${isAlly ? 'text-cyan-300' : 'text-rose-300'}`}>
                {isRaidBoss ? (
                  <>
                    <Skull className="w-3 h-3 text-rose-400" />
                    <span>{isEn ? 'YONKO BOSS' : 'BOSS TỨ HOÀNG'}</span>
                  </>
                ) : isMoba3v3 ? (
                  <span>
                    {p.team === 1
                      ? isEn
                        ? `BLUE #${p.slot}`
                        : `XANH #${p.slot}`
                      : isEn
                        ? `RED #${p.slot}`
                        : `ĐỎ #${p.slot}`}
                  </span>
                ) : isAlly ? (
                  <span>{isEn ? 'YOUR TEAM' : 'ĐỘI CỦA BẠN'}</span>
                ) : (
                  <span>{isEn ? 'OPPONENT' : 'ĐỐI THỦ GHÉP TRẬN'}</span>
                )}
              </span>
              {isMe && (
                <span className="rounded bg-amber-400 px-1.5 py-0.2 text-[9px] font-black text-stone-950">
                  {isEn ? 'YOU' : 'BẠN'}
                </span>
              )}
              {p.isBot && !isRaidBoss && !isMoba3v3 && (
                <span className="rounded bg-purple-500/25 border border-purple-400/50 px-1.5 py-0.2 text-[9px] font-black text-purple-200">
                  {isEn ? 'AI BOT' : 'BOT HẢI TẶC'}
                </span>
              )}
              {p.isVip && (
                <span className="inline-flex items-center gap-0.5 rounded bg-amber-400/20 border border-amber-300/50 px-1.5 py-0.2 text-[9px] font-black text-amber-200">
                  <Crown className="w-2.5 h-2.5" />
                  VIP
                </span>
              )}
            </div>

            {p.locked ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/70 bg-emerald-500/25 px-2 py-0.5 text-[9px] font-black text-emerald-200 shadow-[0_0_10px_rgba(16,185,129,0.45)] shrink-0">
                <Check className="w-2.5 h-2.5" />
                {isEn ? 'LOCKED' : 'ĐÃ KHÓA'}
              </span>
            ) : isTurnActive ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-400 px-2 py-0.5 text-[9px] font-black text-stone-950 animate-pulse shrink-0">
                <Zap className="w-2.5 h-2.5" />
                {banPickPhase === 'BAN'
                  ? isEn
                    ? 'BANNING'
                    : 'ĐANG CẤM'
                  : isEn
                    ? 'PICKING'
                    : 'ĐANG CHỌN'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-600/70 bg-slate-900/80 px-2 py-0.5 text-[9px] font-bold text-slate-300 shrink-0">
                <Clock className="w-2.5 h-2.5" />
                {isMoba3v3
                  ? isEn
                    ? 'Waiting'
                    : 'Chờ lượt'
                  : isEn
                    ? 'Selecting...'
                    : 'Đang chọn...'}
              </span>
            )}
          </div>

          {/* Main Avatar + Player Info + Rank Crest */}
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`relative shrink-0 overflow-hidden rounded-xl border-2 bg-slate-950 ${
                largeSplash ? 'h-20 w-20 sm:h-24 sm:w-20' : 'h-16 w-16 sm:h-20 sm:w-16'
              } ${
                isAlly
                  ? 'border-amber-300 ring-2 ring-cyan-400/40'
                  : 'border-rose-400 ring-2 ring-fuchsia-500/40'
              }`}
            >
              <CharacterPortrait id={p.fighterId} className="h-full w-full" />
              <span className="absolute bottom-0 inset-x-0 bg-black/80 text-center font-mono text-[9px] font-black text-amber-300 py-0.5">
                {fMeta.tier}
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="truncate font-display text-sm sm:text-base font-black text-white">
                <PlayerTag name={p.username} />
              </div>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px]">
                <span className="font-bold truncate" style={{ color: rMeta.accentHex }}>
                  {isEn ? rMeta.titleEn : rMeta.titleVi}
                </span>
                <span className="text-slate-500">·</span>
                <span className="font-mono font-bold text-amber-300">
                  {formatBountyCompact(p.bountyElo, lang)}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="font-bold text-cyan-200 truncate">
                  {localizedHeroName}
                </span>
                <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-300 shrink-0">
                  <Trophy className="w-3 h-3 text-amber-400" />
                  {p.wins} {isEn ? 'W' : 'Thắng'}
                </span>
              </div>
            </div>

            {p.rankedRp !== null && (
              <div className="hidden sm:flex shrink-0">
                <RankEmblem rp={p.rankedRp} topPlace={p.topPlace} size="sm" showLabel isEn={isEn} />
              </div>
            )}
          </div>
        </div>
      );
    };

    return (
      <>
        {renderIncomingInvitePopup()}

        {/* FULL-SCREEN 1.8S DIAGONAL CONQUEROR HAKI VS CLASH REVEAL BANNER */}
        {showVsClashSplash && (
          <div
            data-testid="match-found-vs-clash-banner"
            onClick={() => setShowVsClashSplash(false)}
            className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[#050811]/95 p-4 sm:p-6 pointer-events-auto cursor-pointer overflow-y-auto"
          >
            {/* Diagonal Split Cyan-Gold vs Crimson-Violet Haki Background */}
            <div
              className="pointer-events-none fixed inset-0 opacity-45"
              style={{
                background:
                  'linear-gradient(115deg, rgba(6,182,212,0.38) 0%, rgba(251,191,36,0.22) 46%, rgba(244,63,94,0.42) 54%, rgba(139,92,246,0.35) 100%)',
              }}
            />

            <div className="relative w-full max-w-6xl my-auto flex flex-col items-center gap-5">
              <div className="inline-flex items-center gap-2 rounded-full border-2 border-amber-300 bg-gradient-to-r from-amber-500/25 via-red-600/30 to-amber-500/25 px-5 py-1.5 text-xs sm:text-sm font-black uppercase tracking-widest text-amber-200 shadow-[0_0_30px_rgba(251,191,36,0.45)]">
                <Zap className="w-4 h-4 text-amber-300" />
                <span>
                  {isEn ? 'MATCH FOUND — VS CLASH!' : 'ĐÃ TÌM THẤY TRẬN ĐẤU — VS CLASH!'}
                </span>
              </div>

              <h2 className="font-display text-2xl sm:text-4xl font-black text-white uppercase tracking-wider text-center drop-shadow-[0_4px_20px_rgba(0,0,0,0.9)]">
                {resolveModeLabel(draftMode)} · {isEn ? `ROOM #${draftRoomCode}` : `PHÒNG #${draftRoomCode}`}
              </h2>

              <div className="w-full grid grid-cols-1 lg:grid-cols-11 items-center gap-4">
                {/* Team 1: Blue / Your Squad */}
                <div className="lg:col-span-5 space-y-3 min-w-0">
                  <div className="text-xs font-black uppercase tracking-widest text-cyan-300 flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-amber-300" />
                    <span>
                      {isMoba3v3
                        ? isEn
                          ? `BLUE TEAM (${allyTeamPlayers.length}/5)`
                          : `ĐỘI XANH (${allyTeamPlayers.length}/5)`
                        : isEn
                          ? `YOUR TEAM (${allyTeamPlayers.length})`
                          : `PHE ĐỒNG ĐỘI CỦA BẠN (${allyTeamPlayers.length})`}
                    </span>
                  </div>
                  {allyTeamPlayers.map((p) => renderParticipantVsCard(p, true, !isMoba3v3))}
                </div>

                {/* Center Conqueror VS Lightning Emblem */}
                <div className="lg:col-span-1 flex items-center justify-center py-1">
                  <ConquerorVsCrestSvg large />
                </div>

                {/* Team 2: Red / Matched Opponents */}
                <div className="lg:col-span-5 space-y-3 min-w-0">
                  <div className="text-xs font-black uppercase tracking-widest text-rose-300 flex items-center lg:justify-end gap-1.5">
                    <Swords className="w-4 h-4 text-rose-400" />
                    <span>
                      {isMoba3v3
                        ? isEn
                          ? `RED TEAM (${rivalShowcasePlayers.length}/5)`
                          : `ĐỘI ĐỎ (${rivalShowcasePlayers.length}/5)`
                        : isEn
                          ? `OPPONENTS (${rivalShowcasePlayers.length})`
                          : `ĐỐI THỦ GHÉP TRẬN (${rivalShowcasePlayers.length})`}
                    </span>
                  </div>
                  {rivalShowcasePlayers.map((p) => renderParticipantVsCard(p, false, !isMoba3v3))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowVsClashSplash(false)}
                className="mt-2 rounded-full border border-amber-300/60 bg-slate-950/90 px-5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-400 hover:text-stone-950 transition-colors cursor-pointer"
              >
                {isEn
                  ? 'Tap anywhere to enter Hero Draft →'
                  : 'Chạm bất kỳ để vào Chọn Đấu Sĩ ngay →'}
              </button>
            </div>
          </div>
        )}

        {/* MAIN 30S COMPETITIVE MULTI-PLAYER AVATAR DRAFT OVERLAY */}
        <div
          data-testid="online-draft-screen"
          className="fixed inset-0 z-50 w-screen h-screen overflow-hidden flex flex-col bg-transparent text-slate-100 pointer-events-auto"
        >
          {/* Compact Top Header Bar */}
          <div className="shrink-0 border-b border-white/15 bg-[#060b16]/92 backdrop-blur-md px-3.5 sm:px-5 py-2.5 max-sm:py-1.5 lp:py-1 flex flex-wrap max-sm:flex-nowrap lp:flex-nowrap items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="flex lp:hidden flex-wrap items-center gap-2 text-xs font-bold text-amber-300">
                <span className="inline-flex max-sm:hidden items-center gap-1 rounded-md bg-amber-400/15 border border-amber-400/45 px-2 py-0.5 text-[10px] font-black uppercase">
                  <Zap className="w-3 h-3 text-amber-300" />
                  <span>{isEn ? 'MATCH READY' : 'ĐÃ GHÉP TRẬN THÀNH CÔNG'}</span>
                </span>
                <span className="max-sm:text-[11px] max-sm:leading-tight max-sm:line-clamp-1">
                  {resolveModeLabel(draftMode)} · {isEn ? `ROOM #${draftRoomCode}` : `PHÒNG #${draftRoomCode}`}
                </span>
                {isMoba3v3 && (
                  <span className="hidden md:inline-flex items-center gap-1 rounded-md border border-emerald-400/45 bg-emerald-950/60 px-2 py-0.5 text-[10px] font-extrabold text-emerald-200">
                    {isEn
                      ? 'Grand Line Rift · 20 Towers · Fog of War'
                      : 'Grand Line Rift · 20 Trụ · Sương Mù'}
                  </span>
                )}
              </div>
              <h2 className="mt-0.5 lp:mt-0 font-display text-base max-sm:text-sm max-sm:leading-snug sm:text-xl lp:text-sm font-black text-white uppercase tracking-wide line-clamp-2 sm:line-clamp-1">
                {isBanPickStage
                  ? (
                    <>
                      <span className="max-sm:hidden">{isEn ? '1-2-2-2-2-1 Draft · ' : 'Cấm/Chọn 1-2-2-2-2-1 · '}</span>
                      {banPickPhase === 'BAN'
                        ? isEn
                          ? 'Ban Phase (Select 1 Hero to Ban)'
                          : 'Giai Đoạn Cấm Tướng'
                        : isEn
                          ? 'Pick Phase (1 Hero per Player)'
                          : 'Chọn Tướng 3D · Bổ Trợ · Linh Vật'}
                    </>
                  )
                  : draftStage === 'HERO_PICK'
                    ? isEn
                      ? 'Step 1: Hero 3D Demo · Outfits · Pet · Support'
                      : 'Bước 1: Demo Tướng 3D · Trang Phục · Linh Vật · Bổ Trợ'
                    : isEn
                      ? 'Step 2: Discuss & Select Flagship (60s)'
                      : 'Bước 2: Thảo Luận & Chọn Chiến Hạm (60s)'}
              </h2>
            </div>

            <div className="flex flex-wrap max-sm:flex-nowrap items-center gap-2 max-w-full shrink-0">
              <div className="hidden xl:flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-950/35 px-2.5 py-1 text-[11px] font-semibold text-emerald-200">
                <Shield className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
                <span>
                  {isEn
                    ? 'Server-refereed match'
                    : 'Trận đấu do máy chủ phân xử'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowVsClashSplash(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/50 bg-rose-950/45 hover:bg-rose-900/60 px-2.5 py-1.5 text-xs font-black text-rose-200 cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                <span className="max-sm:hidden">{isEn ? 'View VS' : 'Xem Màn VS'}</span>
                <span className="sm:hidden">VS</span>
              </button>

              <div
                className={`rounded-xl border px-3.5 py-1 lp:flex lp:items-center lp:gap-2 lp:py-0 text-center shadow-[0_0_16px_rgba(251,191,36,0.2)] ${
                  secondsRemaining <= 5
                    ? 'border-rose-400 bg-rose-950/80'
                    : 'border-amber-400/60 bg-slate-950'
                }`}
              >
                <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                  {draftStage === 'SHIP_DRAFT'
                    ? isEn
                      ? 'SHIP DRAFT'
                      : 'CHỌN THUYỀN'
                    : isBanPickStage
                      ? banPickPhase === 'BAN'
                        ? isEn
                          ? 'BAN TURN'
                          : 'LƯỢT CẤM'
                        : isEn
                          ? 'PICK TURN'
                          : 'LƯỢT CHỌN'
                      : isEn
                        ? 'COUNTDOWN'
                        : 'ĐẾM NGƯỢC'}
                </div>
                <div
                  className={`font-mono text-lg sm:text-xl font-black tabular-nums leading-tight ${
                    secondsRemaining <= 5
                      ? 'text-rose-300 animate-pulse'
                      : 'text-amber-300'
                  }`}
                >
                  {secondsRemaining}s
                </div>
              </div>
            </div>
          </div>

          {draftStage === 'HERO_PICK' || isBanPickStage ? (
            (() => {
              const activePreviewFighter =
                isBanPickStage && banPickPhase === 'BAN' && selectedBanTarget
                  ? selectedBanTarget
                  : isSoloRelay1v1
                    ? (soloRelayPicks[activeSoloPickSlot] ?? selectedFighter)
                    : selectedFighter;
              const previewEntry = FIGHTER_CATALOG[activePreviewFighter] ?? FIGHTER_CATALOG.luffy;
              const localizedSelectedName = getLocalizedFighterName(activePreviewFighter, lang);
              const ownedSkinsForSelected = getSkinsForFighter(activePreviewFighter).filter(
                (sk) => sk.id === 'skin_default' || Boolean(profile?.ownedSkins.includes(sk.id))
              );
              prefetchSkinModels(ownedSkinsForSelected.map((sk) => sk.id)); // idempotent, deduped
              const activeSkinId = ownedSkinsForSelected.some((sk) => sk.id === selectedSkin)
                ? selectedSkin
                : 'skin_default';
              const ownedPetSet = new Set<string>(
                profile?.ownedPets ?? (profile?.equippedPetId ? [profile.equippedPetId] : [])
              );
              const pickBlocked =
                (isTeamRelay1v1 && sameTeamLockedFighterIds.includes(selectedFighter)) ||
                (isBanPickStage &&
                  (!isMyBanPickTurn ||
                    !canPickFighterInMobaDraft(
                      selectedFighter,
                      bannedFighterIds,
                      sameTeamLockedFighterIds
                    )));

              return (
                <div className="flex-1 min-h-0 flex flex-col lg:flex-row lp:flex-row">
                  <DraftSeats players={allyTeamPlayers} myUid={myUid} acting={activeTurnSlots} isEn={isEn} />
                  {/* LEFT STAGE: TRANSPARENT 3D LIVE SHOWCASE + OUTFIT STRIP */}
                  <div
                    data-testid="online-draft-hero-3d-stage"
                    onPointerDown={(e) => {
                      previewDragRef.current = { active: true, lastX: e.clientX };
                    }}
                    onPointerMove={(e) => {
                      if (!previewDragRef.current.active) return;
                      const dx = e.clientX - previewDragRef.current.lastX;
                      previewDragRef.current.lastX = e.clientX;
                      onRotateModel?.(dx * 0.014);
                    }}
                    onPointerUp={() => {
                      previewDragRef.current.active = false;
                    }}
                    onPointerCancel={() => {
                      previewDragRef.current.active = false;
                    }}
                    onWheel={(e) => {
                      onZoomModel?.(e.deltaY > 0 ? 0.14 : -0.14);
                    }}
                    className="relative lg:w-[39%] xl:w-[37%] lp:w-[27%] min-h-[245px] lg:min-h-0 lp:min-h-0 flex flex-col justify-between p-3 sm:p-4 lp:p-1.5 bg-transparent select-none cursor-grab active:cursor-grabbing"
                  >
                    {/* Upright phones and tablets: the hero on the left, controls and details on the right */}
                    <HeroStageArea
                      onArea={onStageArea}
                      className="hidden tall:block tall:absolute tall:inset-y-2 tall:left-1 tall:w-[44%] lp:block lp:min-h-0 lp:flex-1"
                    />
                    {/* Top 3D Stage Controls */}
                    <div className="flex lp:hidden items-start justify-between tall:justify-end tall:self-end tall:w-[54%] gap-2 pointer-events-none">
                      <div className="tall:hidden rounded-xl border border-amber-300/35 bg-[#060b16]/80 px-3 py-1.5 backdrop-blur-md">
                        <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                          {isEn ? 'Live 3D Hero & Outfit Demo' : 'Demo 3D Tướng & Trang Phục'}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-300">
                          {isEn ? 'Drag 360° · Scroll to Zoom' : 'Kéo xoay 360° · Cuộn để zoom'}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 max-sm:gap-1 pointer-events-auto">
                        <button
                          type="button"
                          onClick={() => onRotateModel?.(-0.6)}
                          title={isEn ? 'Rotate Left' : 'Xoay trái'}
                          className="rounded-lg border border-white/15 bg-[#060b16]/85 p-1.5 text-slate-200 hover:border-amber-300 hover:text-amber-200 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRotateModel?.(0.6)}
                          title={isEn ? 'Rotate Right' : 'Xoay phải'}
                          className="rounded-lg border border-white/15 bg-[#060b16]/85 p-1.5 text-slate-200 hover:border-amber-300 hover:text-amber-200 cursor-pointer"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onZoomModel?.(-0.2)}
                          title={isEn ? 'Zoom In' : 'Phóng to'}
                          className="rounded-lg border border-white/15 bg-[#060b16]/85 p-1.5 text-slate-200 hover:border-amber-300 hover:text-amber-200 cursor-pointer"
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onZoomModel?.(0.2)}
                          title={isEn ? 'Zoom Out' : 'Thu nhỏ'}
                          className="rounded-lg border border-white/15 bg-[#060b16]/85 p-1.5 text-slate-200 hover:border-amber-300 hover:text-amber-200 cursor-pointer"
                        >
                          <ZoomOut className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onResetZoom?.()}
                          className="rounded-lg border border-white/15 bg-[#060b16]/85 px-2 py-1 text-[10px] font-bold text-slate-300 hover:border-amber-300 cursor-pointer"
                        >
                          Reset
                        </button>
                      </div>
                    </div>

                    {/* Bottom 3D Stage Glass Card: Hero Specs + Outfit Selector */}
                    <div className="mt-auto tall:self-end tall:w-[54%] max-sm:p-2.5 rounded-2xl border border-white/15 bg-[#060b16]/86 backdrop-blur-md p-3 space-y-2.5 lp:rounded-xl lp:p-1.5 lp:space-y-1 pointer-events-auto">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="lp:hidden max-sm:hidden h-10 w-10 rounded-xl overflow-hidden border border-amber-400/70 bg-slate-950 shrink-0">
                            <CharacterPortrait id={activePreviewFighter} className="w-full h-full" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-display text-sm sm:text-base lp:text-sm font-black text-white line-clamp-2 sm:line-clamp-1">
                                {localizedSelectedName}
                              </span>
                              <span className="rounded border border-amber-400/55 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[9.5px] font-black text-amber-200">
                                {previewEntry.tier}
                              </span>
                            </div>
                            <div className="lp:hidden text-[10.5px] font-bold text-slate-300 flex items-center gap-2">
                              <span className="text-emerald-300">HP {previewEntry.combatStats.baseHp}</span>
                              <span className="text-rose-300">ATK {previewEntry.combatStats.attackPower}</span>
                              <span className="text-cyan-300">CRIT {previewEntry.combatStats.critRatePct}%</span>
                            </div>
                          </div>
                        </div>
                        <span className="lp:hidden max-sm:hidden rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-black text-amber-200 shrink-0">
                          {ownedSkinsForSelected.length} {isEn ? 'Outfits' : 'Trang Phục'}
                        </span>
                      </div>

                      {!(isBanPickStage && banPickPhase === 'BAN') && (
                        <DraggableHorizontalStrip
                          testId="draft-hero-skin-strip"
                          ariaLabel={isEn ? 'Select Hero Outfit' : 'Chọn Trang Phục Tướng'}
                        >
                          {ownedSkinsForSelected.map((sk) => {
                            const isActive = activeSkinId === sk.id;
                            const shortName = getShortSkinName(sk, lang);
                            return (
                              <button
                                key={sk.id}
                                type="button"
                                disabled={isLocked}
                                title={getLocalizedSkinName(sk.id, sk.name, lang)}
                                onPointerEnter={() => prefetchSkinModels([sk.id], true)}
                                onClick={() => {
                                  const targetHero = isSoloRelay1v1
                                    ? soloRelayPicks[0]
                                    : activePreviewFighter;
                                  prefetchSkinModels([sk.id], true);
                                  onPreviewHero3D?.(targetHero, sk.id);
                                  onSelectDraft({
                                    fighterId: targetHero,
                                    ...(isSoloRelay1v1 ? { squadIds: soloRelayPicks } : {}),
                                    skinId: sk.id,
                                    locked: false,
                                  });
                                }}
                                className={`group relative w-[92px] shrink-0 rounded-xl border p-1 text-left transition-all duration-150 flex flex-col gap-1 ${
                                  isLocked ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer'
                                } ${
                                  isActive
                                    ? 'border-amber-400 ring-2 ring-amber-400/70 bg-amber-500/15 shadow-[0_0_16px_rgba(251,191,36,0.3)]'
                                    : 'border-white/12 bg-slate-900/90 hover:border-amber-300/55 hover:bg-slate-800/90'
                                }`}
                              >
                                <div className="relative w-full">
                                  <SkinVisualThumbnail
                                    skin={sk}
                                    fighterId={activePreviewFighter}
                                    size="md"
                                    active={isActive}
                                    className="!w-full !h-[62px]"
                                  />
                                  {isActive && (
                                    <span className="absolute top-1 left-1 z-20 inline-flex h-4 w-4 items-center justify-center rounded-full border border-amber-100 bg-amber-400 text-stone-950 shadow">
                                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                                    </span>
                                  )}
                                </div>
                                <div
                                  className={`line-clamp-1 px-0.5 text-[9.5px] font-bold leading-tight ${
                                    isActive ? 'text-amber-200' : 'text-slate-200'
                                  }`}
                                >
                                  {shortName}
                                </div>
                              </button>
                            );
                          })}
                        </DraggableHorizontalStrip>
                      )}
                    </div>
                  </div>

                  {/* RIGHT STAGE: TEAMS VS SUMMARY + HERO GRID / SUPPORT & PET LOADOUT */}
                  <div className="lg:w-[61%] xl:w-[63%] flex-1 min-h-0 min-w-0 flex flex-col bg-[#070d1b]/95 border-t lg:border-t-0 lg:border-l lp:border-t-0 lp:border-l border-white/15 backdrop-blur-md">
                    <div className="flex-1 min-h-0 overflow-y-auto px-3.5 sm:px-4 lp:px-2 py-3 max-sm:py-2 lp:py-1.5 space-y-3 tall:space-y-0 tall:flex tall:flex-col tall:gap-3 max-sm:gap-2.5 tall:[&>*]:shrink-0 lp:space-y-1.5 lp:flex lp:flex-col lp:[&>*]:shrink-0">

            {/* PHASE STEPPER OR 1-2-2-2-2-1 BAN / PICK TURN BAR + BANNED HEROES TRAY */}
            {isBanPickStage ? (
              <div
                data-testid="moba-ban-pick-bar"
                className="rounded-2xl border border-amber-400/35 bg-[#070c19] p-3 max-sm:p-2 lp:rounded-xl lp:p-1 space-y-2.5 max-sm:space-y-1.5 lp:space-y-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-black ${
                      isMyBanPickTurn && !isLocked
                        ? 'border-amber-300 bg-amber-400/20 text-amber-200 animate-pulse'
                        : activeTurnTeam === 1
                          ? 'border-cyan-400/50 bg-cyan-950/50 text-cyan-200'
                          : 'border-rose-400/50 bg-rose-950/50 text-rose-200'
                    }`}
                  >
                    {banPickPhase === 'BAN' ? (
                      <Ban className="w-4 h-4 text-rose-300 shrink-0" />
                    ) : (
                      <Swords className="w-4 h-4 text-amber-300 shrink-0" />
                    )}
                    <span>
                      {isMyBanPickTurn && !isLocked
                        ? banPickPhase === 'BAN'
                          ? isEn
                            ? 'YOUR TURN TO BAN · Select 1 Hero to Ban!'
                            : 'LƯỢT CẤM CỦA BẠN · Chọn 1 Tướng để Cấm!'
                          : isEn
                            ? 'YOUR TURN TO PICK · Auto-lock at zero'
                            : 'LƯỢT CHỌN CỦA BẠN · Hết giờ tự chốt tướng'
                        : activeTurnTeam === 1
                          ? isEn
                            ? `Blue Team Turn (Slots ${activeTurnSlots.join(', ')})`
                            : `Lượt Đội Xanh (Ghế ${activeTurnSlots.join(', ')})`
                          : isEn
                            ? `Red Team Turn (Slots ${activeTurnSlots.join(', ')})`
                            : `Lượt Đội Đỏ (Ghế ${activeTurnSlots.join(', ')})`}
                    </span>
                  </div>

                  <div role="status" className="lp:hidden text-xs font-semibold text-slate-200">
                    {isEn ? '5v5 · Seat' : '5v5 · Ghế'} #{mySlot}
                    {' · '}{isEn ? 'Phase' : 'Lượt'} {activeTurnIndex + 1}/{MOBA_DRAFT_TURNS.length}
                    {isLocked ? (isEn ? ' · Locked' : ' · Đã khóa') :
                      nextPick > activeTurnIndex && (
                        <span className="text-cyan-200">
                          {isEn ? ' · You pick in phase ' : ' · Bạn chọn ở lượt '}{nextPick + 1}
                        </span>
                      )}
                  </div>
                  {/* Banned Heroes Tray */}
                  <div
                    data-testid="moba-banned-heroes-tray"
                    className="flex items-center gap-2 flex-wrap lp:flex-nowrap lp:gap-1 lp:shrink-0"
                  >
                    <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-wider text-rose-300">
                      <Ban className="w-3.5 h-3.5 shrink-0" />
                      <span className="lp:hidden">{isEn ? 'Banned:' : 'Đã Cấm:'}</span>
                    </span>
                    {[0, 1].map((banSlotIdx) => {
                      const banFid = bannedFighterIds[banSlotIdx] ?? banHistory[banSlotIdx]?.fighterId;
                      if (!banFid) {
                        return (
                          <div
                            key={`ban_empty_${banSlotIdx}`}
                            className="h-9 w-9 rounded-lg border border-dashed border-rose-500/40 bg-rose-950/20 flex items-center justify-center text-[10px] font-black text-rose-400/70"
                          >
                            <Ban className="w-3.5 h-3.5" />
                          </div>
                        );
                      }
                      const bName = getLocalizedFighterName(banFid, lang);
                      return (
                        <div
                          key={`ban_${banFid}_${banSlotIdx}`}
                          title={bName}
                          className="relative inline-flex items-center gap-1.5 rounded-lg border border-rose-400/75 bg-rose-950/70 pr-2 max-sm:pr-0 lp:pr-0 overflow-hidden"
                        >
                          <div className="relative h-9 w-9 shrink-0">
                            <CharacterPortrait id={banFid} className="h-full w-full grayscale opacity-70" />
                            <div className="absolute inset-0 flex items-center justify-center bg-rose-950/45">
                              <Ban className="w-4 h-4 text-rose-400" />
                            </div>
                          </div>
                          <span className="lp:hidden max-sm:hidden text-[11px] font-bold text-rose-200 max-w-[90px] truncate">
                            {bName}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <DraftSeatsLine allies={allyTeamPlayers} rivals={rivalShowcasePlayers} myUid={myUid} acting={activeTurnSlots} />

                {/* 1-2-2-2-2-1 Turn Order Pills */}
                <div className="grid max-sm:hidden lp:hidden grid-cols-8 gap-1.5">
                  {MOBA_DRAFT_TURNS.map((step, idx) => {
                    const isCurrent = idx === activeTurnIndex;
                    const isDone = idx < activeTurnIndex;
                    const isBlue = step.team === 1;
                    return (
                      <div
                        key={`turn_${idx}`}
                        className={`rounded-lg border px-2 py-1.5 text-center transition-all ${
                          isCurrent
                            ? isBlue
                              ? 'border-cyan-300 bg-cyan-500/25 text-white ring-1 ring-cyan-300/60'
                              : 'border-rose-300 bg-rose-500/25 text-white ring-1 ring-rose-300/60'
                            : isDone
                              ? 'border-emerald-500/40 bg-emerald-950/25 text-emerald-300'
                              : 'border-slate-800 bg-slate-950/70 text-slate-400'
                        }`}
                      >
                        <div className="text-[9.5px] font-black uppercase tracking-wider">
                          {step.phase === 'BAN'
                            ? isEn
                              ? 'BAN'
                              : 'CẤM'
                            : isEn
                              ? 'PICK'
                              : 'CHỌN'}{' '}
                          · {isBlue ? (isEn ? 'BLUE' : 'XANH') : isEn ? 'RED' : 'ĐỎ'}
                        </div>
                        <div className="font-mono text-[10px] font-bold opacity-90">
                          {step.slots.map((s) => `#${s}`).join(' & ')}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div
                data-testid="draft-phase-stepper"
                className="grid grid-cols-2 gap-2.5 rounded-xl border border-white/10 bg-[#070c19] p-2"
              >
                <div
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-black transition-colors ${
                    draftStage === 'HERO_PICK'
                      ? 'border border-amber-400/75 bg-amber-400/15 text-amber-200'
                      : 'border border-emerald-400/55 bg-emerald-500/15 text-emerald-200'
                  }`}
                >
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-black/40 font-mono text-[11px]">
                    {draftStage === 'SHIP_DRAFT' ? <Check className="w-3.5 h-3.5" /> : '1'}
                  </span>
                  <span className="truncate">
                    {isEn ? 'Step 1 · Select Fighter' : 'Bước 1 · Chọn Đấu Sĩ'}
                  </span>
                </div>

                <div
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-black transition-colors ${
                    draftStage === 'SHIP_DRAFT'
                      ? 'border border-cyan-400/75 bg-cyan-500/20 text-cyan-100'
                      : 'border border-slate-800 bg-slate-950/60 text-slate-400'
                  }`}
                >
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-black/40 font-mono text-[11px]">
                    2
                  </span>
                  <span className="truncate">
                    {isEn
                      ? 'Step 2 · Flagship Council (60s)'
                      : 'Bước 2 · Thảo Luận & Chọn Chiến Hạm (60s)'}
                  </span>
                </div>
              </div>
            )}

            {/* Live Squad Voice Comms Bar during Hero Pick & Ship Draft */}
            <div className="tall:order-last lp:order-last">
              <TeamVoiceChatWidget
                variant="lobby"
                roomCodeOverride={draftRoomCode}
                forceShow
              />
            </div>

            {/* PROMINENT TEAM 1 (ĐỒNG ĐỘI) VS TEAM 2 (ĐỐI THỦ GHÉP TRẬN) AVATAR SHOWCASE HEADER */}
            <div
              data-testid="draft-vs-avatar-header"
              className="tall:order-last lp:hidden rounded-2xl border border-white/10 bg-[#070b16]/95 p-3 sm:p-4"
            >
              <div className="grid grid-cols-1 lg:grid-cols-11 items-center gap-3 min-w-0">
                {/* Left Wing: Blue Team (Slots 1-5 in MOBA) or Ally Team */}
                <div className="lg:col-span-5 space-y-2.5 min-w-0">
                  <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-cyan-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                      <span>
                        {isMoba3v3
                          ? isEn
                            ? `BLUE TEAM (${allyTeamPlayers.length}/5)`
                            : `ĐỘI XANH (${allyTeamPlayers.length}/5)`
                          : isEn
                            ? `YOUR TEAM (${allyTeamPlayers.length})`
                            : `ĐỘI CỦA BẠN (${allyTeamPlayers.length})`}
                      </span>
                    </span>
                    <span className="text-amber-200/90 tabular-nums">
                      {allyTeamPlayers.filter((x) => x.locked).length}/{allyTeamPlayers.length}{' '}
                      {isEn ? 'Locked' : 'Đã Khóa'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 min-w-0">
                    {allyTeamPlayers.map((p) => renderParticipantVsCard(p, true, false))}
                  </div>
                </div>

                {/* Center VS Emblem */}
                <div className="lg:col-span-1 flex items-center justify-center">
                  <ConquerorVsCrestSvg />
                </div>

                {/* Right Wing: Red Team (Slots 6-10 in MOBA) or Opponents */}
                <div className="lg:col-span-5 space-y-2.5 min-w-0">
                  <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-rose-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Swords className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      <span>
                        {isMoba3v3
                          ? isEn
                            ? `RED TEAM (${rivalShowcasePlayers.length}/5)`
                            : `ĐỘI ĐỎ (${rivalShowcasePlayers.length}/5)`
                          : isEn
                            ? `OPPONENTS (${rivalShowcasePlayers.length})`
                            : `ĐỐI THỦ GHÉP TRẬN (${rivalShowcasePlayers.length})`}
                      </span>
                    </span>
                    <span className="text-rose-200/90">
                      {rivalShowcasePlayers.filter((x) => x.locked).length}/
                      {rivalShowcasePlayers.length} {isEn ? 'Locked' : 'Đã Khóa'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 min-w-0">
                    {rivalShowcasePlayers.map((p) => renderParticipantVsCard(p, false, false))}
                  </div>
                </div>
              </div>
            </div>

                {/* Tab Switcher: Hero Pool vs Support & Pet */}
                <div className="flex flex-wrap lp:flex-nowrap items-center justify-between gap-2 pb-1 border-b border-white/10">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="online-draft-tab-heroes"
                      onClick={() => setHeroPanelTab('heroes')}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-black transition-colors cursor-pointer ${
                        heroPanelTab === 'heroes'
                          ? 'border-amber-400 bg-amber-400 text-stone-950 shadow'
                          : 'border-slate-700 bg-slate-900/80 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <Swords className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Select Hero' : 'Chọn Tướng'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="online-draft-tab-loadout"
                      onClick={() => setHeroPanelTab('loadout')}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-black transition-colors cursor-pointer ${
                        heroPanelTab === 'loadout'
                          ? 'border-cyan-400 bg-cyan-400 text-stone-950 shadow'
                          : 'border-cyan-500/40 bg-cyan-950/40 text-cyan-200 hover:border-cyan-400/75'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Support & Pet' : 'Bổ Trợ & Linh Vật'}</span>
                    </button>
                  </div>
                  <span className="hidden lg:inline text-[10.5px] font-bold text-slate-400">
                    {isEn ? '3D Preview updates live' : 'Demo 3D tự cập nhật bên trái'}
                  </span>
                </div>

                {heroPanelTab === 'loadout' ? (
                  <div className="space-y-3.5">
                    {/* Bổ Trợ (Summoner Spell [F] for 5v5 OR Tactical Kit Preview for 1v1/2v2) */}
                    <section className="rounded-xl border border-cyan-400/35 bg-[#081224] p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black uppercase tracking-wider text-cyan-200">
                          {isMoba3v3
                            ? isEn
                              ? 'Summoner Support Skill [F]'
                              : 'Phép Bổ Trợ Xuất Trận [F]'
                            : isEn
                              ? 'Tactical Support Kit (Hotbar Goal · Max 2)'
                              : 'Vật Phẩm Bổ Trợ Chiến Thuật (Tối Đa 2)'}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400">
                          {isMoba3v3
                            ? isEn
                              ? 'Press [F] in match'
                              : 'Bấm phím [F] trong trận'
                            : `${effectiveBattleItemIds.length}/2`}
                        </span>
                      </div>
                      {isMoba3v3 && (
                        <div className="mb-2.5">
                          <RiftBuildInlinePanel key={selectedFighter} hero={selectedFighter} en={isEn} />
                        </div>
                      )}
                      {isMoba3v3 ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {MOBA_SUMMONER_SPELLS.map((spell) => {
                            const isPicked = effectiveSummonerSpellId === spell.id;
                            return (
                              <button
                                key={spell.id}
                                type="button"
                                data-testid={`online-draft-spell-${spell.id}`}
                                onClick={() => setActiveSummonerChoice(spell.id)}
                                className={`relative pl-[4.25rem] min-h-[4rem] rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                                  isPicked
                                    ? 'border-amber-300 ring-2 ring-amber-400/60 bg-amber-500/12'
                                    : 'border-slate-700/80 bg-slate-900/80 hover:border-cyan-400/60'
                                }`}
                              >
                                <span className="absolute left-2 top-2">
                                  <SpellIcon id={spell.id} accentHex={spell.accentHex} size={46} />
                                </span>
                                <div className="flex items-center justify-between gap-1">
                                  <span
                                    className="text-xs font-black"
                                    style={{ color: spell.accentHex }}
                                  >
                                    {isEn ? spell.nameEn : spell.nameVi}
                                  </span>
                                  <span className="text-[9.5px] font-mono text-slate-400">
                                    {spell.cooldownSec}s
                                  </span>
                                </div>
                                <p className="mt-1 text-[10px] text-slate-300 leading-snug">
                                  {isEn ? spell.descEn : spell.descVi}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {BATTLE_ITEMS_CATALOG.map((item) => {
                            const isPicked = effectiveBattleItemIds.includes(item.id);
                            return (
                              <button
                                key={item.id}
                                type="button"
                                data-testid={`online-draft-item-${item.id}`}
                                onClick={() => {
                                  const next = isPicked
                                    ? effectiveBattleItemIds.filter((id) => id !== item.id)
                                    : effectiveBattleItemIds.length >= 2
                                      ? [...effectiveBattleItemIds.slice(1), item.id]
                                      : [...effectiveBattleItemIds, item.id];
                                  setActiveBattleItemsChoice(next);
                                }}
                                className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                                  isPicked
                                    ? 'border-amber-300 ring-2 ring-amber-400/60 bg-amber-500/12'
                                    : 'border-slate-700/80 bg-slate-900/80 hover:border-cyan-400/60'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span
                                    className="text-xs font-black truncate"
                                    style={{ color: item.accentHex }}
                                  >
                                    {isEn ? item.shortNameEn : item.shortName}
                                  </span>
                                  <span className="text-[9px] font-mono text-amber-200 shrink-0">
                                    {item.hotkeyLabel}
                                  </span>
                                </div>
                                <p className="mt-1 text-[10px] text-slate-300 leading-snug line-clamp-2">
                                  {isEn ? item.effectBadgeEn : item.effectBadgeVi}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </section>

                    {/* Linh Vật (Companion Pet) */}
                    <section className="rounded-xl border border-amber-400/30 bg-[#081224] p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black uppercase tracking-wider text-amber-200">
                          {isEn ? 'Companion Pet' : 'Chọn Linh Vật Đồng Hành'}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400">
                          {ownedPetSet.size}/{PETS_CATALOG.length}{' '}
                          {isEn ? 'Owned' : 'Đã Sở Hữu'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        <button
                          type="button"
                          data-testid="online-draft-pet-none"
                          onClick={() => setActivePetChoice(null)}
                          className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                            effectivePetId === null
                              ? 'border-amber-300 ring-2 ring-amber-400/60 bg-slate-800/90'
                              : 'border-slate-700/80 bg-slate-900/80 hover:border-slate-500'
                          }`}
                        >
                          <div className="text-xs font-black text-slate-200">
                            {isEn ? 'No Pet' : 'Không Mang Linh Vật'}
                          </div>
                          <p className="mt-1 text-[10px] text-slate-400">
                            {isEn ? 'Solo fighter appearance' : 'Ra trận thuần đấu sĩ'}
                          </p>
                        </button>

                        {PETS_CATALOG.map((pet) => {
                          const isOwned = ownedPetSet.has(pet.id);
                          const isPicked = effectivePetId === pet.id;
                          const petLv = clampPetLevel(profile?.petLevels?.[pet.id] ?? 1);
                          return (
                            <button
                              key={pet.id}
                              type="button"
                              data-testid={`online-draft-pet-${pet.id}`}
                              disabled={!isOwned}
                              onClick={() => setActivePetChoice(pet.id)}
                              className={`relative pl-[4.3rem] min-h-[4.25rem] rounded-xl border p-2.5 text-left transition-all ${
                                isPicked
                                  ? 'border-amber-300 ring-2 ring-amber-400/60 bg-amber-500/12 cursor-pointer'
                                  : isOwned
                                    ? 'border-slate-700/80 bg-slate-900/80 hover:border-amber-300/60 cursor-pointer'
                                    : 'border-slate-800/70 bg-slate-950/60 opacity-45 cursor-not-allowed'
                              }`}
                            >
                              <span className="absolute left-2 top-2">
                                <PetThumb modelPath={pet.modelPath} accentHex={pet.visual.accentHex} size={48} dim={!isOwned} />
                              </span>
                              <div className="flex items-center justify-between gap-1">
                                <span
                                  className="text-xs font-black truncate"
                                  style={{ color: pet.visual.accentHex }}
                                >
                                  {pet.visual.favoriteFoodEmoji}{' '}
                                  {getLocalizedPetName(pet.id, pet.nameVi, lang)}
                                </span>
                                <span className="text-[9px] font-mono text-slate-300 shrink-0">
                                  {isOwned ? `Lv.${petLv}` : isEn ? 'Locked' : 'Khóa'}
                                </span>
                              </div>
                              <p className="mt-1 text-[10px] text-slate-300 leading-snug line-clamp-2">
                                {isEn ? pet.buffSummaryEn : pet.buffSummaryVi}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  </div>
                ) : (
                  <>

                {/* KIỂU 1 (RANKED_1V1): 3-Hero Relay Squad Picker Bar */}
                {isSoloRelay1v1 && (
                  <div
                    data-testid="draft-solo-relay-3heroes"
                    className="rounded-2xl border border-amber-400/45 bg-[#081022] p-3 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-black uppercase tracking-wider text-amber-300">
                        ⚔️ {isEn ? 'SELECT 3 DISTINCT HEROES (UNLIMITED RELAY)' : 'CHỌN 3 TƯỚNG LUÂN PHIÊN (VÔ HẠN THỜI GIAN)'}
                      </span>
                      <span className="text-[11px] font-semibold text-cyan-200">
                        {isEn ? 'Click a slot, then pick a hero below' : 'Bấm ô Tướng #1/#2/#3 rồi chọn tướng bên dưới'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {([0, 1, 2] as const).map((slotIdx) => {
                        const fidSlot = soloRelayPicks[slotIdx];
                        const activeSlot = activeSoloPickSlot === slotIdx;
                        return (
                          <button
                            key={slotIdx}
                            type="button"
                            disabled={isLocked}
                            onClick={() => setActiveSoloPickSlot(slotIdx)}
                            className={`flex items-center gap-2 rounded-xl border p-2 text-left transition-all ${
                              activeSlot
                                ? 'border-amber-400 ring-2 ring-amber-400/60 bg-amber-500/15'
                                : 'border-white/15 bg-slate-900/85 hover:border-amber-300/60'
                            }`}
                          >
                            <CharacterPortrait id={fidSlot} className="w-9 h-9 rounded-lg border border-amber-300/60 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <div className="text-[9.5px] font-black uppercase text-amber-300">
                                {slotIdx === 0
                                  ? isEn ? 'Lead #1' : 'Xuất Trận #1'
                                  : isEn ? `Relay #${slotIdx + 1}` : `Dự Bị #${slotIdx + 1}`}
                              </div>
                              <div className="truncate text-xs font-black text-white">
                                {getLocalizedFighterName(fidSlot, lang)}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {isTeamRelay1v1 && (
                  <div className="rounded-xl border border-pink-400/45 bg-pink-500/10 px-3 py-2 text-[11px] font-bold text-pink-200">
                    ⚡ {isEn
                      ? 'Team Relay: All 3 teammates must pick 3 DIFFERENT heroes (teammate picks are locked out below)!'
                      : 'Luân Phiên 3 Người: 3 thành viên cùng đội bắt buộc chọn 3 TƯỚNG KHÁC NHAU (tướng đồng đội đã chọn sẽ bị khóa)!'}
                  </div>
                )}

                {/* 42-FIGHTER SELECTION TOOLBAR + ZERO-OVERFLOW PORTRAIT GRID */}
                <div className="min-w-0 flex flex-col gap-2.5 lp:gap-1.5">
                  {/* On a phone held sideways all filters share one line that scrolls. */}
                  <div className="flex flex-col gap-2.5 max-sm:gap-2 lp:flex-row lp:gap-1.5 lp:overflow-x-auto no-scrollbar lp:[&>*]:shrink-0 lp:[&>*]:flex-nowrap lp:[&_button]:whitespace-nowrap">
                  <HeroRoleChips value={draftRoleFilter} onChange={setDraftRoleFilter} isEn={isEn} />
                  <div className="lp:order-first flex flex-wrap items-center justify-between gap-2 min-w-0">
                    <div className="flex flex-wrap max-sm:flex-nowrap max-sm:max-w-full max-sm:overflow-x-auto no-scrollbar max-sm:[&>*]:shrink-0 lp:flex-nowrap items-center gap-1.5">
                      {(
                        [
                          {
                            id: 'ALL' as const,
                            label: isEn
                              ? `All (${ALL_FIGHTER_IDS.length})`
                              : `Tất Cả (${ALL_FIGHTER_IDS.length})`,
                          },
                          {
                            id: 'UNLOCKED' as const,
                            label: isEn
                              ? `Unlocked (${playableIds.size})`
                              : `Sẵn Sàng (${playableIds.size})`,
                          },
                          {
                            id: 'TOP_SSS' as const,
                            label: isEn ? 'Tier SSS+ / SSS' : 'Bậc SSS+ / SSS',
                          },
                          {
                            id: 'HIGH_SS_S' as const,
                            label: isEn ? 'Tier SS / S' : 'Bậc SS / S',
                          },
                          {
                            id: 'MID_A_C' as const,
                            label: isEn ? 'Tier A · B · C' : 'Bậc A · B · C',
                          },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setDraftTierFilter(tab.id)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-bold cursor-pointer whitespace-nowrap ${
                            draftTierFilter === tab.id
                              ? 'border-amber-400 bg-amber-400 text-stone-950'
                              : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative min-w-0 w-full sm:w-60 lp:w-32 lp:shrink-0">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                      <input
                        type="text"
                        value={draftSearch}
                        onChange={(e) => setDraftSearch(e.target.value)}
                        placeholder={isEn ? 'Search fighters...' : 'Tìm đấu sĩ nhanh...'}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                  </div>
                  </div>

                  <div className="flex-1 min-h-0 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lp:grid-cols-6 xl:grid-cols-6 gap-2.5 lp:gap-1.5 content-start auto-rows-max pr-1 min-w-0">
                    {filteredFighterIds.map((fid) => {
                      const entry = FIGHTER_CATALOG[fid];
                      const localizedName = getLocalizedFighterName(fid, lang);
                      const unlocked = playableIds.has(fid);
                      const isBanned = bannedFighterIds.includes(fid);
                      const pickedByTeammate = sameTeamLockedFighterIds.includes(fid);
                      const isBanTarget =
                        isBanPickStage && banPickPhase === 'BAN' && selectedBanTarget === fid;
                      const isSelected = !isBanPickStage || banPickPhase === 'PICK'
                        ? isSoloRelay1v1
                          ? soloRelayPicks.includes(fid)
                          : selectedFighter === fid
                        : isBanTarget;
                      const isWeeklyFree = profile?.weeklyFreeFighters.includes(fid);
                      const canClickInBan =
                        isBanPickStage && banPickPhase === 'BAN' && isMyBanPickTurn && !isBanned;
                      const canClickInPick =
                        unlocked &&
                        !isLocked &&
                        !(isTeamRelay1v1 && pickedByTeammate) &&
                        (!isBanPickStage ||
                          (isMyBanPickTurn &&
                            canPickFighterInMobaDraft(
                              fid,
                              bannedFighterIds,
                              sameTeamLockedFighterIds
                            )));
                      const isDisabled =
                        isBanPickStage && banPickPhase === 'BAN' ? !canClickInBan : !canClickInPick;

                      const tierBadgeColor: Record<ExcitementTier, string> = {
                        'SSS+': 'text-amber-300',
                        SSS: 'text-rose-300',
                        SS: 'text-fuchsia-300',
                        S: 'text-cyan-300',
                        A: 'text-emerald-300',
                        B: 'text-sky-300',
                        C: 'text-slate-300',
                      };

                      return (
                        <button
                          key={fid}
                          type="button"
                          disabled={isDisabled}
                          onClick={() => {
                            if (isBanPickStage && banPickPhase === 'BAN') {
                              setSelectedBanTarget(fid);
                              return;
                            }
                            const fighterSkins = getSkinsForFighter(fid);
                            const preferred = profile?.loadouts[fid]?.equippedSkinId ?? 'skin_default';
                            const validPreferred = fighterSkins.some(
                              (sk) =>
                                sk.id === preferred &&
                                (sk.id === 'skin_default' || Boolean(profile?.ownedSkins.includes(sk.id)))
                            );
                            if (isSoloRelay1v1) {
                              const nextPicks: [FighterId, FighterId, FighterId] = [...soloRelayPicks] as [
                                FighterId,
                                FighterId,
                                FighterId,
                              ];
                              const existingIdx = nextPicks.indexOf(fid);
                              if (existingIdx >= 0 && existingIdx !== activeSoloPickSlot) {
                                nextPicks[existingIdx] = nextPicks[activeSoloPickSlot];
                              }
                              nextPicks[activeSoloPickSlot] = fid;
                              setSoloRelayPicks(nextPicks);
                              setActiveSoloPickSlot(((activeSoloPickSlot + 1) % 3) as 0 | 1 | 2);
                              onSelectDraft({
                                fighterId: nextPicks[0],
                                squadIds: nextPicks,
                                skinId: validPreferred ? preferred : 'skin_default',
                                locked: false,
                              });
                              return;
                            }
                            onSelectDraft({
                              fighterId: fid,
                              skinId: validPreferred ? preferred : 'skin_default',
                              locked: false,
                            });
                          }}
                          className={`group relative flex flex-col w-full min-w-0 overflow-hidden rounded-xl border bg-[#0b1326] text-left transition-colors duration-150 ${
                            isBanned
                              ? 'border-rose-500/70 text-rose-300 opacity-55 cursor-not-allowed'
                              : isBanTarget
                                ? 'border-rose-400 ring-2 ring-rose-400/80 text-white shadow-[0_0_16px_rgba(244,63,94,0.5)] cursor-pointer'
                                : isSelected
                                  ? 'border-amber-400 ring-2 ring-amber-400/70 text-white shadow-[0_0_16px_rgba(251,191,36,0.4)]'
                                  : !isDisabled
                                    ? 'border-white/15 text-slate-200 hover:border-amber-300/60 cursor-pointer'
                                    : 'border-white/5 text-slate-500 opacity-45 cursor-not-allowed'
                          }`}
                        >
                          <div className="relative aspect-[4/5] w-full overflow-hidden shrink-0">
                            <CharacterPortrait
                              id={fid}
                              className={`h-full w-full ${isBanned ? 'grayscale' : ''}`}
                              imgClassName="w-full h-full object-cover object-[50%_18%]"
                            />
                            <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/80 via-black/25 to-transparent px-1.5 py-1 text-[9px] font-black">
                              <span className={`font-mono ${tierBadgeColor[entry.tier]}`}>
                                {entry.tier}
                              </span>
                              {isBanned ? (
                                <span className="rounded bg-rose-600 px-1 py-0.2 text-[8px] font-black text-white">
                                  BAN
                                </span>
                              ) : pickedByTeammate ? (
                                <span className="rounded bg-cyan-600 px-1 py-0.2 text-[8px] font-black text-white">
                                  {isEn ? 'TEAM' : 'ĐỘI'}
                                </span>
                              ) : (
                                !unlocked &&
                                !(isBanPickStage && banPickPhase === 'BAN') && (
                                  <Lock className="h-3 w-3 text-slate-300" />
                                )
                              )}
                            </div>
                            {isBanned && (
                              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-rose-950/35">
                                <Ban className="h-7 w-7 text-rose-400/90" />
                              </div>
                            )}
                          </div>
                          <div className="bg-[#0b1326] border-t border-white/10 px-2 py-1.5 min-w-0">
                            <div className="truncate text-[10.5px] font-bold text-white leading-tight">
                              {localizedName}
                            </div>
                            <div className="truncate text-[8.5px] text-slate-400 mt-0.5">
                              {isWeeklyFree && !profile?.ownedFighters.includes(fid)
                                ? isEn
                                  ? 'Weekly Free'
                                  : 'Xoay Tua Tuần'
                                : isEn
                                  ? `Tier ${entry.tier}`
                                  : `Bậc ${entry.tier}`}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
                  </>
                )}
                    </div>

                    {/* Sticky Right Bottom Action Bar with Loadout Summary + Ban / Lock In CTA */}
                    <div className="shrink-0 border-t border-white/15 bg-[#060b16]/95 px-4 lp:px-2 py-2.5 lp:py-1 flex flex-wrap lp:flex-nowrap items-center justify-between gap-2.5 min-w-0">
                      <div className="flex flex-wrap lp:flex-nowrap items-center gap-2 lp:min-w-0">
                        <button
                          type="button"
                          onClick={onLeavePrivateRoom}
                          className="rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                        >
                          {isEn ? 'Leave Room' : 'Rời Phòng'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setHeroPanelTab((t) => (t === 'heroes' ? 'loadout' : 'heroes'))}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/45 bg-cyan-950/50 hover:bg-cyan-900/60 px-3 py-2 text-[11px] font-bold text-cyan-100 cursor-pointer"
                        >
                          <span>
                            {isMoba3v3
                              ? `${isEn ? 'Spell' : 'Bổ Trợ'}: ${
                                  isEn
                                    ? MOBA_SUMMONER_SPELLS.find((s) => s.id === effectiveSummonerSpellId)?.nameEn
                                    : MOBA_SUMMONER_SPELLS.find((s) => s.id === effectiveSummonerSpellId)?.nameVi
                                }`
                              : `${isEn ? 'Support' : 'Bổ Trợ'}: ${effectiveBattleItemIds.length}/2`}
                          </span>
                          <span className="lp:hidden text-slate-500">·</span>
                          <span className="lp:hidden text-amber-200">
                            {isEn ? 'Pet' : 'Linh Vật'}:{' '}
                            {effectivePetId
                              ? getLocalizedPetName(
                                  effectivePetId,
                                  getPetById(effectivePetId)?.nameVi ?? effectivePetId,
                                  lang
                                ).split(' ')[0]
                              : isEn
                                ? 'None'
                                : 'Không'}
                          </span>
                        </button>
                      </div>

                      {isBanPickStage && banPickPhase === 'BAN' ? (
                        <button
                          type="button"
                          data-testid="draft-ban-btn"
                          disabled={
                            !isMyBanPickTurn ||
                            !selectedBanTarget ||
                            bannedFighterIds.includes(selectedBanTarget)
                          }
                          onClick={() => {
                            if (selectedBanTarget) {
                              handleSendDraftBan(selectedBanTarget);
                            }
                          }}
                          className={`inline-flex max-sm:w-full items-center justify-center gap-2 rounded-xl px-5 py-2 text-xs sm:text-sm font-black whitespace-nowrap shrink-0 transition-all ${
                            !isMyBanPickTurn || !selectedBanTarget
                              ? 'border border-slate-700 bg-slate-900 text-slate-400 cursor-not-allowed'
                              : 'bg-gradient-to-r from-rose-500 via-red-500 to-orange-500 hover:brightness-110 text-white shadow-[0_6px_22px_rgba(244,63,94,0.45)] cursor-pointer'
                          }`}
                        >
                          <Ban className="h-4 w-4" />
                          <span>
                            {!isMyBanPickTurn
                              ? isEn
                                ? 'Waiting for Ban Turn'
                                : 'Chờ Lượt Cấm'
                              : selectedBanTarget
                                ? isEn
                                  ? `Ban ${getLocalizedFighterName(selectedBanTarget, lang)}`
                                  : `Cấm ${getLocalizedFighterName(selectedBanTarget, lang)}`
                                : isEn
                                  ? 'Ban Hero'
                                  : 'Cấm Tướng'}
                          </span>
                        </button>
                      ) : isBanPickStage ? (
                        <div role="status" className="text-center text-sm font-bold text-amber-200">
                          {isLocked ? (isEn ? 'Locked in' : 'Đã chốt tướng') : !isMyBanPickTurn ? (isEn ? 'Waiting for your turn' : 'Chờ đến lượt bạn') : pickBlocked ? (isEn ? 'Choose another hero' : 'Hãy chọn tướng khác') : isEn ? 'Auto-lock at zero' : 'Hết giờ tự chốt tướng'}
                        </div>
                      ) : (
                        <button
                          type="button"
                          data-testid="draft-lock-in-btn"
                          disabled={isLocked || pickBlocked}
                          onClick={() =>
                            onSelectDraft({
                              fighterId: isSoloRelay1v1 ? soloRelayPicks[0] : selectedFighter,
                              ...(isSoloRelay1v1 ? { squadIds: soloRelayPicks } : {}),
                              skinId: activeSkinId,
                              locked: true,
                            })
                          }
                          className={`inline-flex max-sm:w-full items-center justify-center gap-2 rounded-xl px-5 py-2 text-xs sm:text-sm font-black whitespace-nowrap shrink-0 transition-all ${
                            isLocked
                              ? 'border border-emerald-400 bg-emerald-500/25 text-emerald-200 shadow-[0_0_18px_rgba(16,185,129,0.35)] cursor-default'
                              : pickBlocked
                                ? 'border border-slate-700 bg-slate-900 text-slate-400 cursor-not-allowed'
                                : 'bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-stone-950 shadow-[0_6px_22px_rgba(245,158,11,0.45)] cursor-pointer'
                          }`}
                        >
                          {isLocked ? <Check className="h-4 w-4" /> : <Zap className="h-4 w-4" />}
                          <span>
                            {isLocked
                              ? isMoba3v3
                                ? isEn
                                  ? 'LOCKED · WAITING FOR TEAM'
                                  : 'ĐÃ KHÓA TƯỚNG · CHỜ ĐỘI'
                                : isEn
                                  ? 'LOCKED · WAITING STEP 2'
                                  : 'ĐÃ KHÓA TƯỚNG · CHỜ BƯỚC 2'
                              : isBanPickStage && !isMyBanPickTurn
                                ? isEn
                                  ? 'Waiting for Pick Turn'
                                  : 'Chờ Lượt Chọn'
                                : isMoba3v3 // the 5v5 starts right after the last pick, without a ship step
                                  ? isEn
                                    ? 'Lock In Hero'
                                    : 'Khóa Tướng'
                                  : isEn
                                    ? 'Lock In → Flagship'
                                    : 'Khóa Tướng → Chọn Thuyền'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                  <DraftSeats rival players={rivalShowcasePlayers} myUid={myUid} acting={activeTurnSlots} isEn={isEn} />
                </div>
              );
            })()
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto bg-gradient-to-b from-[#0b1122] via-[#080d1a] to-[#060913] px-3.5 sm:px-6 pt-4 lp:pt-2 space-y-4 lp:space-y-2">
                <div
                  data-testid="draft-phase-stepper"
                  className="grid grid-cols-2 gap-2.5 rounded-xl border border-white/10 bg-[#070c19] p-2"
                >
                  <div className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-black border border-emerald-400/55 bg-emerald-500/15 text-emerald-200">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-black/40 font-mono text-[11px]">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                    <span className="truncate">
                      {isEn ? 'Step 1 · Fighters Locked' : 'Bước 1 · Đã Khóa Đấu Sĩ'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-black border border-cyan-400/75 bg-cyan-500/20 text-cyan-100">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-black/40 font-mono text-[11px]">
                      2
                    </span>
                    <span className="truncate">
                      {isEn
                        ? 'Step 2 · Flagship Council (60s)'
                        : 'Bước 2 · Thảo Luận & Chọn Chiến Hạm (60s)'}
                    </span>
                  </div>
                </div>
                <TeamVoiceChatWidget
                  variant="lobby"
                  roomCodeOverride={draftRoomCode}
                  forceShow
                />
                {/* PHASE 2 (SHIP_DRAFT · 60s): Team Lock Indicators + Auto-Random Pill */}
                <div className="rounded-xl border border-cyan-400/45 bg-[#071327] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-black ${
                        myTeamShipLocked
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : 'border-amber-400/70 bg-amber-500/15 text-amber-200'
                      }`}
                    >
                      {myTeamShipLocked ? <Check className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                      <span>
                        {isEn ? 'Your team: ' : 'Đội Bạn: '}
                        {myTeamShipLocked
                          ? isEn ? 'Locked' : 'Đã Chốt'
                          : isEn ? 'Choosing' : 'Đang Chọn'}
                        {myTeamShipRandomized ? ' (Random)' : ''}
                      </span>
                    </span>

                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-black ${
                        oppTeamShipLocked
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : 'border-rose-400/70 bg-rose-500/15 text-rose-200'
                      }`}
                    >
                      {oppTeamShipLocked ? <Check className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                      <span>
                        {isEn ? 'Enemy team: ' : 'Đối Thủ: '}
                        {oppTeamShipLocked
                          ? isEn ? 'Locked' : 'Đã Chốt'
                          : isEn ? 'Choosing' : 'Đang Chọn'}
                        {oppTeamShipRandomized ? ' (Random)' : ''}
                      </span>
                    </span>
                  </div>

                  <span className="text-[11px] font-bold text-amber-200">
                    {isEn ? 'At 0s a ship is picked at random' : 'Hết giờ sẽ chọn thuyền ngẫu nhiên'}
                  </span>
                </div>

                {/* SHIP_DRAFT VISUAL IMAGE PICKER (1v1) OR TEAM VISUAL SHIP CARDS + COUNCIL (2v2 / 5v5 / CO-OP) */}
                {(() => {
                  const myShipState = resolveProfileShipState(profile);
                  const teamShipMembers = buildOverlayTeamShipMembers(
                    allyTeamPlayers,
                    profile,
                    draftMode === 'TREASURE_RUSH_2V2' ? 2 : isMoba3v3 ? 5 : 3
                  );
                  const teamShipPool = buildSortedTeamShipPool(teamShipMembers);

                  if (draftMode === 'RANKED_1V1') {
                    const visibleShips =
                      draftShipScope === 'OWNED'
                        ? SHIPS_WEAKEST_TO_STRONGEST.filter((s) =>
                            myShipState.ownedShips.includes(s.id)
                          )
                        : SHIPS_WEAKEST_TO_STRONGEST;

                    return (
                      <div
                        data-testid="draft-solo-ship-picker"
                        className="rounded-2xl border border-cyan-400/35 bg-[#081022] p-3 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDraftShipScope('OWNED')}
                              className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer ${
                                draftShipScope === 'OWNED'
                                  ? 'border-cyan-400 bg-cyan-400 text-slate-950'
                                  : 'border-white/10 bg-slate-900 text-slate-300 hover:border-white/30'
                              }`}
                            >
                              {isEn ? 'Owned' : 'Đang Sở Hữu'} ({myShipState.ownedShips.length})
                            </button>
                            <button
                              type="button"
                              onClick={() => setDraftShipScope('ALL')}
                              className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer ${
                                draftShipScope === 'ALL'
                                  ? 'border-cyan-400 bg-cyan-400 text-slate-950'
                                  : 'border-white/10 bg-slate-900 text-slate-300 hover:border-white/30'
                              }`}
                            >
                              {isEn ? 'All' : 'Tất Cả'} ({SHIPS_WEAKEST_TO_STRONGEST.length})
                            </button>
                          </div>
                          <span className="text-[11px] font-bold text-cyan-200">
                            {isEn ? 'Full ship rage fires the cannon' : '100% Nộ Khai Hỏa Đại Pháo'}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          {visibleShips.map((ship) => {
                            const isOwned = myShipState.ownedShips.includes(ship.id);
                            const isSelected = chosenDraftShipId === ship.id;
                            const lvl = clampShipLevel(myShipState.shipLevels[ship.id] ?? 1);
                            const bonuses = computeShipCombatBonuses(ship.id, lvl);
                            const atkPct = Math.round((bonuses.atkMultiplier - 1) * 100);
                            const hpPct = Math.round((bonuses.hpMultiplier - 1) * 100);
                            const isSynergy = ship.synergyFighters.includes(selectedFighter);

                            return (
                              <button
                                key={ship.id}
                                type="button"
                                disabled={!isOwned || myTeamShipLocked}
                                onClick={() => {
                                  setChosenDraftShipId(ship.id);
                                  (
                                    liveOpsClient as { voteRoomShip?: (id: string) => void }
                                  ).voteRoomShip?.(ship.id);
                                }}
                                className={`group relative overflow-hidden rounded-xl border text-left transition-all duration-150 flex flex-col ${
                                  isSelected
                                    ? 'border-amber-400 ring-2 ring-amber-400/70 bg-amber-500/10 shadow-[0_0_20px_rgba(251,191,36,0.32)]'
                                    : isOwned
                                      ? 'border-white/15 bg-slate-900/95 hover:-translate-y-0.5 hover:border-cyan-300/65 cursor-pointer'
                                      : 'border-white/5 bg-slate-950/70 opacity-50 cursor-not-allowed'
                                }`}
                              >
                                <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-950">
                                  <img
                                    src={`/assets/ships/${ship.id}.jpg`}
                                    alt={ship.name}
                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                  />
                                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-black/35" />
                                  <div className="absolute inset-x-1.5 top-1.5 flex items-center justify-between gap-1">
                                    <span
                                      className="rounded-md border border-white/20 bg-slate-950/85 px-1.5 py-0.5 font-mono text-[10px] font-black"
                                      style={{ color: ship.accentHex }}
                                    >
                                      {ship.tier}
                                    </span>
                                    {isSelected ? (
                                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-amber-100 bg-amber-400 text-stone-950 shadow">
                                        <Check className="w-3 h-3 stroke-[3]" />
                                      </span>
                                    ) : !isOwned ? (
                                      <span className="rounded bg-slate-950/85 p-1 text-slate-300">
                                        <Lock className="w-3 h-3" />
                                      </span>
                                    ) : (
                                      <span className="rounded-md bg-slate-950/85 px-1.5 py-0.5 font-mono text-[10px] font-black text-cyan-200">
                                        Lv.{lvl}
                                      </span>
                                    )}
                                  </div>
                                  {isSynergy && (
                                    <span className="absolute bottom-1.5 left-1.5 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-stone-950 shadow">
                                      {isEn ? '★ PERFECT MATCH' : '★ HỢP MỆNH'}
                                    </span>
                                  )}
                                </div>

                                <div className="p-2 space-y-1">
                                  <div className="truncate text-xs font-black text-white">
                                    {ship.name}
                                  </div>
                                  <div className="flex items-center justify-between gap-1 text-[10px] font-bold">
                                    <span className="truncate text-amber-300">
                                      +{atkPct}% ATK · +{hpPct}% HP
                                    </span>
                                    <span
                                      className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-black border"
                                      style={{
                                        borderColor: `${ship.accentHex}55`,
                                        backgroundColor: `${ship.accentHex}1f`,
                                        color: ship.accentHex,
                                      }}
                                    >
                                      {ship.activeCannon.roleBadgeVi}
                                    </span>
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {teamShipPool.map((cand) => {
                          const ship = SHIPS_CATALOG[cand.shipId];
                          if (!ship) return null;
                          const isSelected = chosenDraftShipId === ship.id;
                          const bonuses = computeShipCombatBonuses(
                            ship.id,
                            clampShipLevel(cand.level)
                          );
                          const atkPct = Math.round((bonuses.atkMultiplier - 1) * 100);
                          return (
                            <button
                              key={ship.id}
                              type="button"
                              disabled={myTeamShipLocked}
                              onClick={() => {
                                setChosenDraftShipId(ship.id);
                                (
                                  liveOpsClient as { voteRoomShip?: (id: string) => void }
                                ).voteRoomShip?.(ship.id);
                              }}
                              className={`group relative overflow-hidden rounded-xl border text-left transition-all duration-150 cursor-pointer ${
                                isSelected
                                  ? 'border-amber-400 ring-2 ring-amber-400/70 bg-amber-500/10'
                                  : 'border-white/15 bg-slate-900/95 hover:border-cyan-300/60'
                              }`}
                            >
                              <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-950">
                                <img
                                  src={`/assets/ships/${ship.id}.jpg`}
                                  alt={ship.name}
                                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                />
                                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-black/30" />
                                <span
                                  className="absolute left-1.5 top-1.5 rounded bg-slate-950/85 px-1.5 py-0.5 font-mono text-[9.5px] font-black"
                                  style={{ color: ship.accentHex }}
                                >
                                  {ship.tier} · Lv.{clampShipLevel(cand.level)}
                                </span>
                                {isSelected && (
                                  <span className="absolute right-1.5 top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-stone-950 shadow">
                                    <Check className="w-3 h-3 stroke-[3]" />
                                  </span>
                                )}
                              </div>
                              <div className="px-2 py-1.5">
                                <div className="truncate text-[11px] font-black text-white">
                                  {ship.name}
                                </div>
                                <div className="truncate text-[9.5px] font-bold text-cyan-300">
                                  +{atkPct}% ATK · {ship.activeCannon.roleBadgeVi}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <TeamShipVotingCouncilPanel
                        contextKey={`draft_${draftRoomCode}_${draftMode}`}
                        teamSizeLabel={draftMode === 'TREASURE_RUSH_2V2' ? '2vs2' : isMoba3v3 ? '5vs5' : '3P'}
                        profile={profile}
                        members={teamShipMembers}
                        roomShipState={
                          ((activeDraftRaw as unknown as ExtendedShipRoomFields | null)?.shipVotes ||
                          (activeDraftRaw as unknown as ExtendedShipRoomFields | null)
                            ?.shipChatMessages
                            ? (activeDraftRaw as unknown as ExtendedShipRoomFields)
                            : (rtState.privateRoom as
                                | (ExtendedShipRoomFields & Record<string, unknown>)
                                | null)) ?? null
                        }
                        simulateAiSquadmates={
                          allyTeamPlayers.some((p) => p.isBot) ||
                          allyTeamPlayers.length < (draftMode === 'TREASURE_RUSH_2V2' ? 2 : isMoba3v3 ? 5 : 3)
                        }
                        compact
                        locked={myTeamShipLocked}
                        selectedShipIdOverride={chosenDraftShipId}
                        onSelectShip={(sid) => setChosenDraftShipId(sid)}
                        testId="draft-team-ship-council"
                      />
                    </div>
                  );
                })()}

                {/* Phase 2 Footer: Leave + Primary Lock Ship CTA (always in reach on a phone) */}
                <div className="sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#060913] py-3 lp:py-1.5 min-w-0">
                  <button
                    type="button"
                    onClick={onLeavePrivateRoom}
                    className="rounded-xl border border-white/15 bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-300 hover:bg-slate-800 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    {isEn ? 'Leave Room' : 'Rời Phòng'}
                  </button>

                  <button
                    type="button"
                    data-testid="draft-lock-ship-btn"
                    disabled={myTeamShipLocked}
                    onClick={handleLockDraftShip}
                    className={`inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-black uppercase tracking-wider whitespace-nowrap shrink-0 transition-all ${
                      myTeamShipLocked
                        ? 'border border-emerald-400 bg-emerald-500/25 text-emerald-200 shadow-[0_0_18px_rgba(16,185,129,0.35)] cursor-not-allowed'
                        : 'bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-stone-950 shadow-[0_6px_22px_rgba(245,158,11,0.45)] cursor-pointer'
                    }`}
                  >
                    {myTeamShipLocked ? (
                      <Check className="h-4 w-4 shrink-0" />
                    ) : (
                      <Anchor className="h-4 w-4 shrink-0" />
                    )}
                    <span>
                      {myTeamShipLocked
                        ? isEn
                          ? 'SHIP LOCKED · WAITING FOR THE ENEMY'
                          : 'ĐÃ CHỐT CHIẾN HẠM · CHỜ ĐỐI THỦ'
                        : isEn
                          ? 'LOCK SHIP & START THE MATCH'
                          : 'CHỐT CHIẾN HẠM & VÀO TRẬN'}
                    </span>
                  </button>
                </div>
            </div>
          )}
        </div>
      </>
    );
  }

  return renderIncomingInvitePopup();
};
