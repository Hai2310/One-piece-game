import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Compass,
  Crown,
  Flame,
  Gift,
  KeyRound,
  Loader2,
  LogIn,
  Radio,
  Shield,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  BRAVERY_RP_MAX,
  BRAVERY_SHIELD_COST,
  MVP_BONUS_BRAVERY_RP,
  S_GRADE_BONUS_BRAVERY_RP,
  WIN_STREAK_MAX_BONUS_RP,
  WIN_STREAK_STEP_RP,
  WORLD_KING_ABOVE_STARS,
  WORLD_KING_NAME,
  computeRankedProgress,
  getRankName,
  getRankStarsText,
  normalizeRankedRp,
  readRankedRp,
  readTopPlace,
  type RankedQueueMode,
} from '../../shared/rankedLadder';
import { FIGHTER_CATALOG, type FighterId } from '../../shared/economyCatalog';
import { DEFAULT_STARTER_SHIP_ID, SHIPS_CATALOG } from '../../shared/shipsCatalog';
import {
  BOUNTY_RANK_TIERS,
  INITIAL_BOUNTY_ELO,
  calculateBountyRankTier,
  formatBountyCompact,
  getBountyTierMeta,
  type BountyRankTier,
} from '../../shared/combatConstants';
import { normalizeOnlineQueueMode, type OnlineQueueMode } from '../../shared/protocol';
import {
  liveOpsClient,
  type ClientUserProfile,
  type RealtimeStateSnapshot,
} from '../network/LiveOpsClient';
import { RankEmblem, RankName } from './RankEmblem';
import { LeaderboardPanel } from './LeaderboardPanel';
import { RankShowcase3D } from './rank3d/RankShowcase3D';
import {
  ShipDockModal,
  resolveProfileShipState,
  resolveShipArtworkPath,
} from './ShipDockModal';
import {
  MatchedVsClashAvatarOverlay,
  RANKED_MODE_SPECS,
  RankRoadScreen,
  RankedWaitingRoomScreen,
  StarShardCrestSvg,
  getModeWinShards,
  getModeWinsPerStar,
  resolveExtendedRankInfo,
  type CaptainPresenceKind,
  type MatchedVsClashPlayer,
  type RankedViewId,
  type SocialCaptainItem,
} from './RankedSubScreens';
import { RankRewardsScreen } from './rank/RankChests';
import { rankChestsReady } from '../../shared/rankChests';
import { useI18n } from '../i18n';
import { fillKeys } from '../game/GameSettings';
import { getLocalizedServerNotice } from '../i18n/catalogLocalization';
import { SpotlightFeatureTour } from './SpotlightFeatureTour';
import { shouldAutoTriggerFirstIpGuide } from '../utils/onboardingProgress';

export interface RankedArenaScreenProps {
  profile: ClientUserProfile | null;
  rtState: RealtimeStateSnapshot;
  onJoinOnlineQueue: (mode: OnlineQueueMode) => void;
  onCreatePrivateRoom?: (mode: OnlineQueueMode) => void;
  onJoinPrivateRoom?: (code: string) => void;
  onStartSquadMatchmaking?: (opts: { autoFill: boolean }) => void;
  onOpenShipDock?: () => void;
}

type ExtendedRealtimeSnapshot = RealtimeStateSnapshot & {
  privateRoomCode?: string | null;
};

const RANKED_MODE_VISUAL_ART: Record<
  RankedQueueMode,
  { mapUrl: string; pillsVi: readonly string[]; pillsEn: readonly string[] }
> = {
  RANKED_1V1: {
    mapUrl: '/assets/maps/map_marineford.jpg',
    pillsVi: [
      '⏱️ Không Giới Hạn (∞)',
      '🦸 Chọn 3 Tướng · Hết 3 Tướng Mới Thua',
      '🔄 Đổi Tướng Tự Do',
      '⭐ 3 Thắng = +1★',
    ],
    pillsEn: [
      '⏱️ Unlimited Time (∞)',
      '🦸 Pick 3 Heroes · KO All 3',
      '🔄 Swap Heroes Freely',
      '⭐ 3 Wins = +1★',
    ],
  },
  RANKED_1V1_TEAM_RELAY: {
    mapUrl: '/assets/maps/map_onigashima.jpg',
    pillsVi: [
      '👥 Phòng 3 Người · 3 Tướng Khác Nhau',
      '⏱️ Không Giới Hạn (∞)',
      '⚡ Xin Đổi Người [{tag}] · Đồng Ý [{tag}]',
      '⭐ 2 Thắng = +1★ (+3 Ấn)',
    ],
    pillsEn: [
      '👥 3-Player Room · 3 Unique Heroes',
      '⏱️ Unlimited Time (∞)',
      '⚡ Tag Request [{tag}] · Accept [{tag}]',
      '⭐ 2 Wins = +1★ (+3 Shards)',
    ],
  },
  TREASURE_RUSH_2V2: {
    mapUrl: '/assets/maps/map_dressrosa.jpg',
    pillsVi: [
      '⏱️ Không Giới Hạn (∞)',
      '🏰 Phá Trụ Chính · Hồi Sinh',
      '🚩 3 Đài A·B·C',
      '⭐ 2 Thắng = +1★',
    ],
    pillsEn: [
      '⏱️ Unlimited Time (∞)',
      '🏰 Destroy Nexus · Respawn',
      '🚩 3 Nodes A·B·C',
      '⭐ 2 Wins = +1★',
    ],
  },
  RANKED_3V3: {
    mapUrl: '/assets/maps/map_grandline_rift.jpg',
    pillsVi: [
      '👥 5v5 · Thiếu người có [BOT] vào thay',
      '🗺️ 3 Đường Grand Line Rift',
      '🏰 20 Trụ · 🌫️ Sương Mù Chiến Tranh',
      '⚔️ Mỗi đội cấm 1 · Chọn 1-2-2-2-2-1',
      '⭐ 1 Thắng = +1★ (+6 Ấn)',
    ],
    pillsEn: [
      '👥 5v5 · [BOT]s fill empty seats',
      '🗺️ 3-Lane Grand Line Rift',
      '🏰 20 Towers · 🌫️ Fog of War',
      '⚔️ 1 ban per team · Picks 1-2-2-2-2-1',
      '⭐ 1 Win = +1★ (+6 Shards)',
    ],
  },
};

const RANKED_TACTICAL_PILLARS = [
  {
    id: 'twin_bases',
    icon: '🗺️',
    titleVi: '5v5 · Grand Line Rift',
    titleEn: '5v5 · Grand Line Rift',
    subVi: '3 Đường · 20 Trụ · Sương Mù Chiến Tranh',
    subEn: '3 Lanes · 20 Towers · Fog of War',
    borderClass: 'border-cyan-400/45',
    glowBg: 'from-[#082035] via-[#0a1428] to-[#060b17]',
    titleClass: 'text-cyan-200',
    iconBg: 'bg-cyan-500/20 border-cyan-300/50',
  },
  {
    id: 'three_objectives',
    icon: '🚩',
    titleVi: '3 Đài A·B·C',
    titleEn: '3 Nodes A·B·C',
    subVi: '+35% Nộ · +15% ST · +45% Công Thành',
    subEn: '+35% Rage · +15% DMG · +45% Siege',
    borderClass: 'border-amber-400/45',
    glowBg: 'from-[#261a08] via-[#131428] to-[#060b17]',
    titleClass: 'text-amber-200',
    iconBg: 'bg-amber-500/20 border-amber-300/50',
  },
  {
    id: 'haki_outplay',
    icon: '🛡️',
    titleVi: 'Phản Đòn & Né Haki',
    titleEn: 'Parry & Haki Dodge',
    subVi: '1vs1 Hết HP Là Thắng · Perfect Guard +20% ST',
    subEn: '1vs1 KO to Win · Perfect Guard +20% DMG',
    borderClass: 'border-fuchsia-400/45',
    glowBg: 'from-[#220d2c] via-[#12122a] to-[#060b17]',
    titleClass: 'text-fuchsia-200',
    iconBg: 'bg-fuchsia-500/20 border-fuchsia-300/50',
  },
  {
    id: 'fair_balance',
    icon: '⚖️',
    titleVi: 'Cân Bằng Thực Lực',
    titleEn: 'Fair Skill Balance',
    subVi: 'Chuẩn Hóa HP · Kỹ Năng Định Đoạt',
    subEn: 'Normalized HP · Skill Decides',
    borderClass: 'border-emerald-400/45',
    glowBg: 'from-[#08241d] via-[#0a1526] to-[#060b17]',
    titleClass: 'text-emerald-200',
    iconBg: 'bg-emerald-500/20 border-emerald-300/50',
  },
] as const;

function resolveSafeFighterId(raw: unknown): FighterId {
  if (typeof raw === 'string' && raw in FIGHTER_CATALOG) {
    return raw as FighterId;
  }
  return 'luffy';
}

/** The ranked queue of a match, undefined for a mode without a rank of its own. */
function toRankedQueue(mode: unknown): RankedQueueMode | undefined {
  return RANKED_MODE_SPECS.find((m) => m.id === mode)?.id;
}

function normalizeSocialCaptain(
  raw: Record<string, unknown>,
  defaultIsFriend: boolean
): SocialCaptainItem | null {
  const uid = String(raw.uid ?? raw.id ?? '').trim();
  const username = String(raw.username ?? raw.displayName ?? '').trim();
  if (!uid || !username) return null;

  const bountyElo = Math.max(
    0,
    Number(raw.bountyElo ?? raw.bounty ?? INITIAL_BOUNTY_ELO) || INITIAL_BOUNTY_ELO
  );
  const rankTierRaw = String(raw.rankTier ?? '');
  const validTiers: BountyRankTier[] = [
    'ROOKIE',
    'RISING_STAR',
    'SUPERNOVA',
    'FIFTH_EMPEROR',
    'EMPEROR',
    'PIRATE_KING',
    'WARLORD',
    'COMMANDER',
  ];
  const rankTier: BountyRankTier = validTiers.includes(rankTierRaw as BountyRankTier)
    ? (rankTierRaw as BountyRankTier)
    : calculateBountyRankTier(bountyElo);

  const rankedRp = readRankedRp(raw.rankedRp);
  const wins = Math.max(0, Math.floor(Number(raw.wins ?? 0) || 0));
  const fighterId = resolveSafeFighterId(
    raw.showcaseFighterId ?? raw.fighterId ?? raw.avatarFighterId
  );

  const rawStatus = String(
    raw.presence ?? raw.status ?? raw.presenceStatus ?? raw.activity ?? ''
  ).toUpperCase();
  const isOnline =
    typeof raw.isOnline === 'boolean'
      ? raw.isOnline
      : typeof raw.online === 'boolean'
        ? raw.online
        : rawStatus !== '' && !rawStatus.includes('OFFLINE');

  let presenceKind: CaptainPresenceKind = 'OFFLINE';
  const rawLastSeenVi =
    typeof raw.lastSeenLabelVi === 'string' && raw.lastSeenLabelVi.trim().length > 0
      ? raw.lastSeenLabelVi.trim().replace(/^[^\p{L}\p{N}]+/u, '')
      : 'Gần đây';
  let statusLabelVi = `Offline · ${rawLastSeenVi}`;
  let statusLabelEn = 'Offline · Recently';

  if (isOnline) {
    if (
      rawStatus.includes('MATCH') ||
      rawStatus.includes('ACTIVE') ||
      rawStatus.includes('COMBAT') ||
      rawStatus.includes('PLAYING')
    ) {
      presenceKind = 'IN_MATCH';
      statusLabelVi = 'Đang Trong Trận';
      statusLabelEn = 'In Battle';
    } else if (
      rawStatus.includes('ROOM') ||
      rawStatus.includes('WAIT') ||
      rawStatus.includes('DRAFT') ||
      Boolean(raw.roomCode)
    ) {
      presenceKind = 'CREATING_ROOM';
      statusLabelVi = raw.roomCode
        ? `Đang Tạo Phòng (#${String(raw.roomCode)})`
        : 'Đang Tạo Phòng';
      statusLabelEn = 'In Squad Room';
    } else if (rawStatus.includes('QUEUE')) {
      presenceKind = 'CREATING_ROOM';
      statusLabelVi = 'Đang Tìm Trận';
      statusLabelEn = 'In Queue';
    } else {
      presenceKind = 'LOBBY';
      statusLabelVi = 'Online · Sảnh Chờ';
      statusLabelEn = 'Online · In Lobby';
    }
  }

  if (typeof raw.statusLabel === 'string' && raw.statusLabel.trim().length > 0) {
    statusLabelVi = raw.statusLabel.trim().replace(/^[^\p{L}\p{N}]+/u, '');
    statusLabelEn = getLocalizedServerNotice(statusLabelVi, 'en');
  }

  const isFriend =
    typeof raw.isFriend === 'boolean' || typeof raw.isCrewmate === 'boolean'
      ? Boolean(raw.isFriend || raw.isCrewmate)
      : raw.relation === 'FRIEND' || defaultIsFriend;

  return {
    uid,
    username,
    bountyElo,
    rankTier,
    rankedRp,
    topPlace: readTopPlace(raw.topRank),
    wins,
    fighterId,
    isOnline,
    presenceKind,
    statusLabelVi,
    statusLabelEn,
    isFriend,
    isVip: Boolean(raw.isVip || raw.vipActive),
    roomCode: typeof raw.roomCode === 'string' ? raw.roomCode : null,
  };
}

function parseFriendsApiResponse(
  payload: unknown,
  myUid?: string | null
): SocialCaptainItem[] {
  const byUid = new Map<string, SocialCaptainItem>();
  const pushList = (arr: unknown, defaultFriend: boolean) => {
    if (!Array.isArray(arr)) return;
    for (const item of arr) {
      if (!item || typeof item !== 'object') continue;
      const parsed = normalizeSocialCaptain(item as Record<string, unknown>, defaultFriend);
      if (!parsed || (myUid && parsed.uid === myUid)) continue;
      const prev = byUid.get(parsed.uid);
      if (!prev) {
        byUid.set(parsed.uid, parsed);
      } else {
        byUid.set(parsed.uid, {
          ...prev,
          ...parsed,
          isFriend: prev.isFriend || parsed.isFriend,
          isOnline: prev.isOnline || parsed.isOnline,
        });
      }
    }
  };

  if (Array.isArray(payload)) {
    pushList(payload, false);
  } else if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    pushList(obj.friends, true);
    pushList(obj.onlineFriends, true);
    pushList(obj.offlineFriends, true);
    pushList(obj.onlineCaptains, false);
    pushList(obj.onlinePlayers, false);
    pushList(obj.lobbyCaptains, false);
    pushList(obj.suggested, false);
    pushList(obj.captains, false);
    pushList(obj.directory, false);
    pushList(obj.items, false);
  }

  return Array.from(byUid.values()).sort((a, b) => {
    if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
    if (a.isFriend !== b.isFriend) return a.isFriend ? -1 : 1;
    return b.bountyElo - a.bountyElo;
  });
}

export const RankedArenaScreen: React.FC<RankedArenaScreenProps> = ({
  profile,
  rtState,
  onJoinOnlineQueue,
  onCreatePrivateRoom,
  onJoinPrivateRoom,
  onStartSquadMatchmaking,
  onOpenShipDock,
}) => {
  const { t, isEn } = useI18n();
  const [localShipModalOpen, setLocalShipModalOpen] = useState(false);

  const handleTriggerShipDock = useCallback(() => {
    if (onOpenShipDock) {
      onOpenShipDock();
    } else {
      setLocalShipModalOpen(true);
    }
  }, [onOpenShipDock]);

  const extRt = rtState as ExtendedRealtimeSnapshot;
  const activeRoomCode = extRt.privateRoom?.roomCode ?? extRt.privateRoomCode ?? null;

  const [selectedLadderQueue, setSelectedLadderQueue] = useState<RankedQueueMode>('RANKED_1V1');
  const [rankedTourOpen, setRankedTourOpen] = useState<boolean>(false);
  useEffect(() => {
    if (shouldAutoTriggerFirstIpGuide('RANKED')) {
      const t = window.setTimeout(() => setRankedTourOpen(true), 220);
      return () => window.clearTimeout(t);
    }
  }, []);
  const [activeView, setActiveView] = useState<RankedViewId>(() =>
    activeRoomCode ? 'WAITING_ROOM' : 'HUB'
  );

  // Friends, Room & Matchmaking State
  const [captains, setCaptains] = useState<SocialCaptainItem[]>([]);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [addFriendInput, setAddFriendInput] = useState('');
  const [addingFriendBusy, setAddingFriendBusy] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joiningRoomCode, setJoiningRoomCode] = useState<string | null>(null);
  const [joinRoomFeedback, setJoinRoomFeedback] = useState<{
    text: string;
    tone: 'connecting' | 'emerald' | 'rose';
  } | null>(null);
  const [copiedRoomCode, setCopiedRoomCode] = useState(false);
  const [invitedUids, setInvitedUids] = useState<Record<string, 'INVITED' | 'LINK_COPIED'>>({});
  const [isSearchingMatch, setIsSearchingMatch] = useState(false);
  const [squadQueueTelemetry, setSquadQueueTelemetry] = useState<{
    isQueuing: boolean;
    queueElapsedSec: number;
    estimatedAutoFillSec: number;
  } | null>(null);
  const [hubFeedback, setHubFeedback] = useState<{
    text: string;
    tone: 'emerald' | 'amber' | 'rose';
  } | null>(null);
  const [vsClashPreview, setVsClashPreview] = useState<{
    roomCode: string;
    mode: OnlineQueueMode;
    players: MatchedVsClashPlayer[];
  } | null>(null);

  const feedbackTimerRef = useRef<number | null>(null);
  const joinTimeoutRef = useRef<number | null>(null);
  const joiningRoomCodeRef = useRef<string | null>(null);
  const prevRoomCodeRef = useRef<string | null>(activeRoomCode);
  const pendingAutoInviteRef = useRef<{
    captain: SocialCaptainItem;
    mode: OnlineQueueMode;
  } | null>(null);
  const pendingStartMatchRef = useRef<{ autoFill: boolean } | null>(null);

  const activeRoomMode: OnlineQueueMode = extRt.privateRoom?.mode ?? selectedLadderQueue;

  const showHubFeedback = useCallback(
    (text: string, tone: 'emerald' | 'amber' | 'rose' = 'emerald') => {
      setHubFeedback({ text, tone });
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      feedbackTimerRef.current = window.setTimeout(() => {
        setHubFeedback(null);
        feedbackTimerRef.current = null;
      }, 4200);
    },
    []
  );

  const buildPlayInviteUrl = useCallback((roomCode: string): string => {
    if (typeof window === 'undefined') return `/play?room=${roomCode}`;
    return `${window.location.origin}/play?room=${roomCode}`;
  }, []);

  const fetchFriendsRoster = useCallback(
    async (manual = false) => {
      if (manual) setLoadingFriends(true);
      try {
        const socialClient = liveOpsClient as unknown as {
          fetchSocialCaptains?: () => Promise<unknown[]>;
        };
        if (typeof socialClient.fetchSocialCaptains === 'function') {
          const list = await socialClient.fetchSocialCaptains();
          const parsed = parseFriendsApiResponse(list, profile?.uid);
          if (parsed.length > 0) {
            setCaptains(parsed);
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
          setCaptains(parseFriendsApiResponse(data, profile?.uid));
        }
      } catch {
        // Keep the last list: a lost request says nothing about who is online.
      } finally {
        if (manual) setLoadingFriends(false);
      }
    },
    [profile?.uid]
  );

  useEffect(() => {
    void fetchFriendsRoster(false);
    const timer = window.setInterval(() => {
      void fetchFriendsRoster(false);
    }, 8000);
    return () => {
      window.clearInterval(timer);
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      if (joinTimeoutRef.current !== null) {
        window.clearTimeout(joinTimeoutRef.current);
      }
    };
  }, [fetchFriendsRoster]);

  // Listen for server squad_match_found / match_found / private_room_ready / error_notice packets
  useEffect(() => {
    const unsub = liveOpsClient.onServerPacket((rawPacket) => {
      const pkt = rawPacket as unknown as Record<string, unknown>;
      const pktType = String(pkt.type ?? '');
      if (pktType === 'SQUAD_ROOM_STATE' || pktType === 'private_room_ready') {
        if (pktType === 'private_room_ready' && joiningRoomCodeRef.current) {
          joiningRoomCodeRef.current = null;
          setJoiningRoomCode(null);
          setJoinCodeInput('');
          setJoinRoomFeedback(null);
          if (joinTimeoutRef.current !== null) {
            window.clearTimeout(joinTimeoutRef.current);
            joinTimeoutRef.current = null;
          }
        }
        const isQueuing = Boolean(pkt.isQueuing);
        setSquadQueueTelemetry({
          isQueuing,
          queueElapsedSec: Math.max(0, Number(pkt.queueElapsedSec ?? 0) || 0),
          estimatedAutoFillSec: Math.max(0, Number(pkt.estimatedAutoFillSec ?? 0) || 0),
        });
        setIsSearchingMatch(isQueuing);
        return;
      }

      if (pktType === 'error_notice' && joiningRoomCodeRef.current) {
        const errMsg =
          typeof pkt.message === 'string' && pkt.message.trim().length > 0
            ? getLocalizedServerNotice(pkt.message.trim(), isEn ? 'en' : 'vi')
            : isEn
              ? `Room #${joiningRoomCodeRef.current} not found or already closed.`
              : `Không tìm thấy Phòng #${joiningRoomCodeRef.current} hoặc phòng đã đóng.`;
        joiningRoomCodeRef.current = null;
        setJoiningRoomCode(null);
        if (joinTimeoutRef.current !== null) {
          window.clearTimeout(joinTimeoutRef.current);
          joinTimeoutRef.current = null;
        }
        setJoinRoomFeedback({ text: errMsg, tone: 'rose' });
        showHubFeedback(errMsg, 'rose');
        return;
      }

      if (pktType === 'squad_match_found' || pktType === 'match_found') {
        const rawPlayers = Array.isArray(pkt.players)
          ? pkt.players
          : Array.isArray(pkt.participants)
            ? pkt.participants
            : [];
        const parsedPlayers: MatchedVsClashPlayer[] = rawPlayers
          .map((item, idx): MatchedVsClashPlayer | null => {
            if (!item || typeof item !== 'object') return null;
            const r = item as Record<string, unknown>;
            const prof =
              r.profile && typeof r.profile === 'object'
                ? (r.profile as Record<string, unknown>)
                : null;
            const bounty = Math.max(
              0,
              Number(prof?.bountyElo ?? r.bountyElo ?? INITIAL_BOUNTY_ELO) || INITIAL_BOUNTY_ELO
            );
            return {
              uid: String(prof?.uid ?? r.uid ?? `p_${idx}`),
              username: String(
                prof?.username ?? r.username ?? (isEn ? `Captain #${idx + 1}` : `Thuyền Trưởng #${idx + 1}`)
              ),
              fighterId: resolveSafeFighterId(r.fighterId ?? prof?.showcaseFighterId),
              bountyElo: bounty,
              rankedRp: readRankedRp(prof?.rankedRp ?? r.rankedRp, toRankedQueue(pkt.mode)),
              topPlace: readTopPlace(prof?.topRank ?? r.topRank),
              team: (Number(r.team) === 2 ? 2 : 1) as 1 | 2,
            };
          })
          .filter((x): x is MatchedVsClashPlayer => x !== null);

        if (parsedPlayers.length > 0) {
          setVsClashPreview({
            roomCode: String(pkt.roomCode ?? activeRoomCode ?? 'GRAND'),
            mode: (pkt.mode as OnlineQueueMode) ?? activeRoomMode,
            players: parsedPlayers,
          });
          window.setTimeout(() => setVsClashPreview(null), 2200);
        }
      }
    });
    return () => unsub();
  }, [activeRoomCode, activeRoomMode, isEn, showHubFeedback]);

  // Auto-open WAITING_ROOM whenever a new privateRoom code becomes active (e.g., accepted friend invite or joined by code)
  useEffect(() => {
    const prev = prevRoomCodeRef.current;
    prevRoomCodeRef.current = activeRoomCode;

    if (!prev && activeRoomCode) {
      joiningRoomCodeRef.current = null;
      setJoiningRoomCode(null);
      setJoinRoomFeedback(null);
      if (joinTimeoutRef.current !== null) {
        window.clearTimeout(joinTimeoutRef.current);
        joinTimeoutRef.current = null;
      }
      setActiveView('WAITING_ROOM');
      const rMode = extRt.privateRoom?.mode
        ? normalizeOnlineQueueMode(extRt.privateRoom.mode)
        : undefined;
      if (
        rMode === 'RANKED_1V1' ||
        rMode === 'RANKED_1V1_TEAM_RELAY' ||
        rMode === 'TREASURE_RUSH_2V2' ||
        rMode === 'RANKED_3V3'
      ) {
        setSelectedLadderQueue(rMode);
      }
      return;
    }

    // When room closes because match/draft started, reset searching & return internal view to HUB
    if (prev && !activeRoomCode && (rtState.draftState || rtState.activeMatchStart)) {
      setIsSearchingMatch(false);
      setActiveView('HUB');
    }
  }, [activeRoomCode, extRt.privateRoom?.mode, rtState.activeMatchStart, rtState.draftState]);

  const triggerCreatePrivateRoom = useCallback(
    (mode: OnlineQueueMode) => {
      if (onCreatePrivateRoom) {
        onCreatePrivateRoom(mode);
      } else if (rtState.wsConnected) {
        liveOpsClient.createPrivateRoom(mode, profile?.showcaseFighterId ?? 'luffy');
      } else {
        void liveOpsClient.bootstrapSession().then(() => {
          liveOpsClient.createPrivateRoom(mode, profile?.showcaseFighterId ?? 'luffy');
        });
      }
    },
    [onCreatePrivateRoom, profile?.showcaseFighterId, rtState.wsConnected]
  );

  const handleOpenWaitingRoom = useCallback(
    (targetMode?: RankedQueueMode) => {
      const modeToUse = targetMode ?? selectedLadderQueue;
      if (targetMode) {
        setSelectedLadderQueue(targetMode);
      }
      setIsSearchingMatch(false);
      setActiveView('WAITING_ROOM');
      if (!activeRoomCode || extRt.privateRoom?.mode !== modeToUse) {
        triggerCreatePrivateRoom(modeToUse);
      }
    },
    [activeRoomCode, extRt.privateRoom?.mode, selectedLadderQueue, triggerCreatePrivateRoom]
  );

  const handleJoinPrivateRoomCode = useCallback(
    (rawCode: string) => {
      const clean = rawCode.replace(/[#\s-]+/g, '').toUpperCase();
      if (clean.length < 4 || !/^[A-Z0-9]{4,10}$/.test(clean)) {
        const msg = isEn
          ? 'Please enter a valid Room Code (4–10 letters/numbers, e.g. A7K92P).'
          : 'Vui lòng nhập Mã Phòng hợp lệ (4–10 chữ/số, VD: A7K92P).';
        setJoinRoomFeedback({ text: msg, tone: 'rose' });
        showHubFeedback(msg, 'rose');
        return;
      }

      if (joinTimeoutRef.current !== null) {
        window.clearTimeout(joinTimeoutRef.current);
      }

      setIsSearchingMatch(false);
      joiningRoomCodeRef.current = clean;
      setJoiningRoomCode(clean);
      setJoinRoomFeedback({
        text: isEn
          ? `Connecting to Room #${clean}...`
          : `Đang kết nối vào Phòng #${clean}...`,
        tone: 'connecting',
      });

      if (onJoinPrivateRoom) {
        onJoinPrivateRoom(clean);
      } else if (rtState.wsConnected) {
        liveOpsClient.joinPrivateRoom(clean, profile?.showcaseFighterId ?? 'luffy');
      } else {
        void liveOpsClient.bootstrapSession().then(() => {
          liveOpsClient.joinPrivateRoom(clean, profile?.showcaseFighterId ?? 'luffy');
        });
      }

      // Safety timeout if room does not exist or connection stalls
      joinTimeoutRef.current = window.setTimeout(() => {
        if (joiningRoomCodeRef.current === clean) {
          joiningRoomCodeRef.current = null;
          setJoiningRoomCode(null);
          const timeoutMsg = isEn
            ? `Room #${clean} did not respond. Please verify the Room Code and try again.`
            : `Phòng #${clean} không tồn tại hoặc đã đóng. Vui lòng kiểm tra lại Mã Phòng.`;
          setJoinRoomFeedback({ text: timeoutMsg, tone: 'rose' });
          showHubFeedback(timeoutMsg, 'rose');
        }
        joinTimeoutRef.current = null;
      }, 6000);
    },
    [isEn, onJoinPrivateRoom, profile?.showcaseFighterId, rtState.wsConnected, showHubFeedback]
  );

  const dispatchSquadMatchmakingNow = useCallback(
    (opts: { autoFill: boolean }, roomCodeOverride?: string | null) => {
      const effectiveCode = roomCodeOverride ?? activeRoomCode;
      setIsSearchingMatch(true);

      if (onStartSquadMatchmaking) {
        onStartSquadMatchmaking(opts);
        return;
      }

      const clientAny = liveOpsClient as unknown as {
        startSquadMatchmaking?: (params: {
          autoFill: boolean;
          roomCode?: string;
          mode?: OnlineQueueMode;
        }) => void;
        sendWs: (packet: unknown) => void;
      };

      if (typeof clientAny.startSquadMatchmaking === 'function') {
        clientAny.startSquadMatchmaking({
          autoFill: opts.autoFill,
          roomCode: effectiveCode ?? undefined,
          mode: activeRoomMode,
        });
        return;
      }

      clientAny.sendWs({
        type: 'START_SQUAD_QUEUE',
        roomCode: effectiveCode ?? undefined,
        mode: activeRoomMode,
        autoFill: opts.autoFill,
      });
    },
    [activeRoomCode, activeRoomMode, onStartSquadMatchmaking]
  );

  const handleStartSquadMatchmaking = useCallback(
    (opts: { autoFill: boolean }) => {
      const targetMode = normalizeOnlineQueueMode(activeRoomCode ? activeRoomMode : selectedLadderQueue);
      showHubFeedback(
        targetMode === 'RANKED_3V3'
          ? isEn
            ? 'Entering the 5v5 queue: players first, [BOT]s take seats nobody fills...'
            : 'Đang vào hàng chờ 5v5: ưu tiên người thật, thiếu người thì [BOT] vào thay...'
          : opts.autoFill
            ? isEn
              ? 'Entering matchmaking immediately — auto-filling remaining seats & opponents...'
              : 'Đang vào hàng chờ ngay — tự động tìm người lấp ghế trống & đối thủ...'
            : isEn
              ? 'All seats ready — launching squad matchmaking!'
              : 'Đã đủ ghế đội hình — đang khởi động trận đấu hạng!',
        'amber'
      );

      if (!activeRoomCode) {
        pendingStartMatchRef.current = opts;
        triggerCreatePrivateRoom(selectedLadderQueue);
        return;
      }

      dispatchSquadMatchmakingNow(opts, activeRoomCode);
    },
    [
      activeRoomCode,
      activeRoomMode,
      dispatchSquadMatchmakingNow,
      isEn,
      selectedLadderQueue,
      showHubFeedback,
      triggerCreatePrivateRoom,
    ]
  );

  // Flush queued start request if host clicked Force Start while room code was still being issued
  useEffect(() => {
    if (!activeRoomCode || !pendingStartMatchRef.current) return;
    const queuedOpts = pendingStartMatchRef.current;
    pendingStartMatchRef.current = null;
    dispatchSquadMatchmakingNow(queuedOpts, activeRoomCode);
  }, [activeRoomCode, dispatchSquadMatchmakingNow]);

  const sendRoomInviteToCaptain = useCallback(
    async (captain: SocialCaptainItem, roomCode: string, mode: OnlineQueueMode) => {
      let delivered = false;
      if (captain.isOnline) {
        try {
          delivered = (await liveOpsClient.sendRoomInvite(captain.uid, roomCode, mode)).deliveredOnline;
        } catch {
          // Not delivered: the link below still works.
        }
      }
      if (!delivered) {
        try {
          await navigator.clipboard.writeText(buildPlayInviteUrl(roomCode));
        } catch {
          // Ignore clipboard restrictions
        }
      }
      setInvitedUids((prev) => ({ ...prev, [captain.uid]: delivered ? 'INVITED' : 'LINK_COPIED' }));
      window.setTimeout(() => {
        setInvitedUids((prev) => {
          const next = { ...prev };
          delete next[captain.uid];
          return next;
        });
      }, 3800);
      showHubFeedback(
        delivered
          ? isEn
            ? `Sent seat invite for Room #${roomCode} to ${captain.username}!`
            : `Đã gửi lời mời vào ghế Phòng #${roomCode} tới ${captain.username}!`
          : isEn
            ? `${captain.username} is busy or offline. Room #${roomCode} link copied, send it to them!`
            : `${captain.username} đang bận hoặc offline. Đã chép link phòng #${roomCode} để bạn gửi qua Zalo/Discord!`,
        delivered ? 'emerald' : 'amber'
      );
    },
    [buildPlayInviteUrl, isEn, showHubFeedback]
  );

  useEffect(() => {
    if (!activeRoomCode || !pendingAutoInviteRef.current) return;
    const pending = pendingAutoInviteRef.current;
    pendingAutoInviteRef.current = null;
    void sendRoomInviteToCaptain(pending.captain, activeRoomCode, pending.mode);
  }, [activeRoomCode, sendRoomInviteToCaptain]);

  const handleCaptainInviteClick = useCallback(
    (captain: SocialCaptainItem) => {
      if (activeRoomCode) {
        void sendRoomInviteToCaptain(captain, activeRoomCode, activeRoomMode);
        return;
      }
      pendingAutoInviteRef.current = { captain, mode: selectedLadderQueue };
      triggerCreatePrivateRoom(selectedLadderQueue);
    },
    [activeRoomCode, activeRoomMode, selectedLadderQueue, sendRoomInviteToCaptain, triggerCreatePrivateRoom]
  );

  const handleAddFriendSubmit = async (targetQueryRaw?: string) => {
    const query = (targetQueryRaw ?? addFriendInput).trim();
    if (!query || addingFriendBusy) return;
    setAddingFriendBusy(true);
    try {
      const socialClient = liveOpsClient as unknown as {
        addFriendByQuery?: (q: string) => Promise<{
          addedCaptain?: Record<string, unknown>;
          friends?: unknown[];
          friendshipStatus?: string;
          messageVi?: string;
        }>;
      };

      if (typeof socialClient.addFriendByQuery === 'function') {
        const result = await socialClient.addFriendByQuery(query);
        const isPending = result.friendshipStatus && result.friendshipStatus !== 'FRIEND';
        if (Array.isArray(result.friends) && result.friends.length > 0) {
          const parsed = parseFriendsApiResponse(result.friends, profile?.uid);
          if (parsed.length > 0) setCaptains(parsed);
        } else if (!isPending && result.addedCaptain) {
          const added = normalizeSocialCaptain(result.addedCaptain, true);
          if (added) {
            setCaptains((prev) => [added, ...prev.filter((c) => c.uid !== added.uid)]);
          }
        }
        if (!targetQueryRaw) setAddFriendInput('');
        showHubFeedback(
          isEn
            ? isPending
              ? `Sent friend request to "${query}". Waiting for acceptance!`
              : `Added Captain "${query}" to your Friends list!`
            : result.messageVi ||
                (isPending
                  ? `Đã gửi lời mời kết bạn tới "${query}"! Đang chờ đối phương chấp nhận.`
                  : `Đã kết bạn thành công với "${query}"! Có thể bấm Mời Vào Ghế ngay.`),
          'emerald'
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
          target: query,
          query,
          usernameOrCode: query,
          identifier: query,
          username: query,
          referralCode: query.toUpperCase(),
          code: query.toUpperCase(),
          friendUid: query,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
        friend?: Record<string, unknown>;
        addedCaptain?: Record<string, unknown>;
        friends?: unknown[];
      };

      if (!res.ok) {
        if (res.status === 404 && query.startsWith('cap_')) {
          setCaptains((prev) =>
            prev.map((c) => (c.uid === query ? { ...c, isFriend: true } : c))
          );
        } else {
          throw new Error(
            (payload.error && getLocalizedServerNotice(payload.error, isEn ? 'en' : 'vi')) ||
              (isEn
                ? 'Captain or Fleet Code not found.'
                : 'Không tìm thấy Thuyền Trưởng hoặc Mã Hạm Đội này.')
          );
        }
      } else if (Array.isArray(payload.friends) && payload.friends.length > 0) {
        const parsed = parseFriendsApiResponse(payload.friends, profile?.uid);
        if (parsed.length > 0) setCaptains(parsed);
      } else if (payload.addedCaptain || payload.friend) {
        const added = normalizeSocialCaptain(
          (payload.addedCaptain ?? payload.friend)!,
          true
        );
        if (added) {
          setCaptains((prev) => [added, ...prev.filter((c) => c.uid !== added.uid)]);
        }
      }

      if (!targetQueryRaw) setAddFriendInput('');
      showHubFeedback(
        (payload.message && getLocalizedServerNotice(payload.message, isEn ? 'en' : 'vi')) ||
          (isEn
            ? `Added Captain "${query}" to your Friends list!`
            : `Đã kết bạn thành công với "${query}"!`),
        'emerald'
      );
      void fetchFriendsRoster(false);
    } catch (err: unknown) {
      showHubFeedback(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not add friend right now.'
            : 'Không thể kết bạn lúc này, vui lòng kiểm tra lại Tên / Mã Hạm Đội.',
        'rose'
      );
    } finally {
      setAddingFriendBusy(false);
    }
  };

  const handleCopyRoomCodeOnly = async () => {
    if (!activeRoomCode) return;
    try {
      await navigator.clipboard.writeText(activeRoomCode);
      showHubFeedback(
        isEn ? `Copied Room Code: ${activeRoomCode}` : `Đã sao chép Mã Phòng: ${activeRoomCode}`,
        'emerald'
      );
    } catch {
      // Ignore clipboard restrictions
    }
  };

  const handleCopyRoomInviteUrl = async () => {
    if (!activeRoomCode) return;
    try {
      await navigator.clipboard.writeText(buildPlayInviteUrl(activeRoomCode));
      setCopiedRoomCode(true);
      window.setTimeout(() => setCopiedRoomCode(false), 2200);
      showHubFeedback(
        isEn
          ? `Copied Room #${activeRoomCode} invite link!`
          : `Đã sao chép link mời Phòng #${activeRoomCode}!`,
        'emerald'
      );
    } catch {
      // Ignore clipboard restrictions
    }
  };

  const handleSwitchWaitingRoomMode = useCallback(
    (nextMode: RankedQueueMode) => {
      setSelectedLadderQueue(nextMode);
      setIsSearchingMatch(false);
      const clientAny = liveOpsClient as unknown as {
        changePrivateRoomMode?: (mode: OnlineQueueMode) => void;
      };
      if (typeof clientAny.changePrivateRoomMode === 'function') {
        clientAny.changePrivateRoomMode(nextMode);
      } else {
        triggerCreatePrivateRoom(nextMode);
      }
    },
    [triggerCreatePrivateRoom]
  );

  const handleCancelSquadQueue = useCallback(() => {
    setIsSearchingMatch(false);
    setSquadQueueTelemetry(null);
    const clientAny = liveOpsClient as unknown as {
      cancelSquadMatchmaking?: () => void;
      sendWs: (packet: unknown) => void;
    };
    if (typeof clientAny.cancelSquadMatchmaking === 'function') {
      clientAny.cancelSquadMatchmaking();
    } else {
      clientAny.sendWs({ type: 'CANCEL_SQUAD_QUEUE', roomCode: activeRoomCode ?? undefined });
    }
  }, [activeRoomCode]);

  const handleLeaveWaitingRoomAndBack = useCallback(() => {
    setIsSearchingMatch(false);
    setSquadQueueTelemetry(null);
    pendingStartMatchRef.current = null;
    liveOpsClient.leaveRoom();
    liveOpsClient.cancelQueue();
    setActiveView('HUB');
  }, []);

  // Ranked progression calculations
  const rankedMap = normalizeRankedRp(profile?.rankedRp);
  const chestsReady = profile?.rankChests ? rankChestsReady(profile.rankChests).count : 0;
  const currentRp = rankedMap[selectedLadderQueue];
  const currentRank = resolveExtendedRankInfo(currentRp);
  const playerBounty = Math.max(
    INITIAL_BOUNTY_ELO,
    Math.round(profile?.bountyElo ?? INITIAL_BOUNTY_ELO)
  );
  const playerBountyTier = getBountyTierMeta(calculateBountyRankTier(playerBounty));
  const gatedProgress = computeRankedProgress(
    currentRp,
    profile ? playerBounty : undefined
  );
  const lang = isEn ? 'en' : 'vi';
  const rankName = getRankName(currentRank, lang);
  /** The name "Hải Thần" goes with the queue whose points won the place. */
  const topPlaceIn = (mode: RankedQueueMode) =>
    profile?.topRank?.mode === mode ? readTopPlace(profile.topRank) : null;
  const topPlace = topPlaceIn(selectedLadderQueue);

  const selectedModeSpec =
    RANKED_MODE_SPECS.find((m) => m.id === selectedLadderQueue) ?? RANKED_MODE_SPECS[0];

  const wins = profile?.wins ?? 0;
  const losses = profile?.losses ?? 0;
  const totalMatches = Math.max(1, wins + losses);
  const winRatePct = Math.round((wins / totalMatches) * 100);
  const winStreak = profile?.winStreak ?? 0;
  const nextStreakBonusRp = Math.min(
    WIN_STREAK_MAX_BONUS_RP,
    WIN_STREAK_STEP_RP * Math.max(0, winStreak)
  );

  /** What the next stars lead to: the next step, or the World King from Legend on. */
  const nextRankName = currentRank.isMax ? WORLD_KING_NAME[lang] : getRankName({ look: currentRank.look + 1 }, lang);
  const starsToNextRank = Math.max(
    1,
    currentRank.isMax ? WORLD_KING_ABOVE_STARS + 1 - currentRank.legendStars : currentRank.maxStars6 - currentRank.stars6
  );
  const shardsNeededForNextStar = Math.max(
    1,
    currentRank.shardsPerStar - currentRank.starShards
  );

  const onlineCaptainsCount = useMemo(
    () => captains.filter((c) => c.isOnline).length,
    [captains]
  );

  // ==================== FULL-SCREEN DEDICATED SUB-SCREENS ====================

  if (activeView === 'RANK_ROAD') {
    return (
      <div
        data-testid="ranked-arena-screen"
        className="pointer-events-auto flex-1 min-h-0 w-full flex flex-col overflow-hidden"
      >
        <RankRoadScreen
          isEn={isEn}
          selectedLadderQueue={selectedLadderQueue}
          rankedMap={rankedMap}
          topPlace={topPlace}
          onSelectLadderQueue={(m) => setSelectedLadderQueue(m)}
          onBackToHub={() => setActiveView('HUB')}
          onOpenRewards={() => setActiveView('RANK_REWARDS')}
          onOpenLeaderboard={() => setActiveView('LEADERBOARD')}
        />
      </div>
    );
  }

  if (activeView === 'LEADERBOARD') {
    return (
      <div
        data-testid="ranked-arena-screen"
        className="pointer-events-auto flex-1 min-h-0 w-full flex flex-col overflow-hidden bg-[#050812]/96"
      >
        <header className="shrink-0 z-10 border-b border-cyan-300/25 bg-gradient-to-r from-[#071528]/98 via-[#0c1430]/98 to-[#071528]/98 px-4 sm:px-6 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.55)]">
          <div className="mx-auto w-full max-w-[1440px] flex items-center gap-3">
            <button
              type="button"
              data-testid="ranked-board-back-btn"
              onClick={() => setActiveView('HUB')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-300/50 bg-[#0c1428] hover:bg-cyan-300 hover:text-stone-950 px-3.5 py-2 text-xs font-extrabold text-cyan-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Back to Ranked Hub' : 'Quay lại Sảnh Đấu Hạng'}</span>
            </button>
            <h1 className="font-display text-lg sm:text-xl font-black text-white tracking-wide uppercase truncate">
              {isEn ? 'Leaderboards' : 'Bảng Xếp Hạng'}
            </h1>
          </div>
        </header>
        <div className="flex-1 min-h-0 px-4 sm:px-6 py-3">
          <div className="mx-auto h-full w-full max-w-[1440px]">
            <LeaderboardPanel profile={profile} isEn={isEn} />
          </div>
        </div>
      </div>
    );
  }

  if (activeView === 'RANK_REWARDS') {
    return (
      <div
        data-testid="ranked-arena-screen"
        className="pointer-events-auto flex-1 min-h-0 w-full flex flex-col overflow-hidden"
      >
        <RankRewardsScreen
          profile={profile}
          isEn={isEn}
          rankedMap={rankedMap}
          onBackToHub={() => setActiveView('HUB')}
          onOpenRoad={() => setActiveView('RANK_ROAD')}
        />
      </div>
    );
  }

  // ==================== VIEW 1: MÀN HÌNH CHÍNH ĐẤU HẠNG ('HUB') ====================

  return (
    <div
      data-testid="ranked-arena-screen"
      className="pointer-events-auto flex-1 min-h-0 w-full flex flex-col overflow-hidden bg-[#050812]/96"
    >
      {/* Dedicated Full-Screen Waiting Room Overlay (Portaled to <main> when activeView === 'WAITING_ROOM') */}
      {activeView === 'WAITING_ROOM' && (
        <RankedWaitingRoomScreen
          isEn={isEn}
          profile={profile}
          rtState={rtState}
          activeRoomCode={activeRoomCode}
          activeRoomMode={activeRoomMode}
          captains={captains}
          loadingFriends={loadingFriends}
          invitedUids={invitedUids}
          copiedRoomCode={copiedRoomCode}
          addFriendInput={addFriendInput}
          addingFriendBusy={addingFriendBusy}
          feedbackBanner={hubFeedback}
          isSearchingMatch={isSearchingMatch}
          squadQueueTelemetry={squadQueueTelemetry}
          onCancelSquadQueue={handleCancelSquadQueue}
          onDismissFeedback={() => setHubFeedback(null)}
          onLeaveAndBack={handleLeaveWaitingRoomAndBack}
          onSwitchRoomMode={handleSwitchWaitingRoomMode}
          onCopyRoomCode={() => void handleCopyRoomCodeOnly()}
          onCopyRoomInviteUrl={() => void handleCopyRoomInviteUrl()}
          onRefreshFriends={() => void fetchFriendsRoster(true)}
          onInviteCaptain={handleCaptainInviteClick}
          onAddFriendInputChange={setAddFriendInput}
          onAddFriendSubmit={(q) => void handleAddFriendSubmit(q)}
          onStartSquadMatchmaking={handleStartSquadMatchmaking}
          onOpenShipDock={handleTriggerShipDock}
        />
      )}

      {!onOpenShipDock && (
        <ShipDockModal
          open={localShipModalOpen}
          onClose={() => setLocalShipModalOpen(false)}
          profile={profile}
          activeFighterId={profile?.showcaseFighterId ?? 'luffy'}
        />
      )}

      {/* Matched VS Clash Avatar Overlay */}
      <MatchedVsClashAvatarOverlay
        open={Boolean(vsClashPreview && !rtState.draftState)}
        isEn={isEn}
        mode={vsClashPreview?.mode ?? activeRoomMode}
        roomCode={vsClashPreview?.roomCode ?? activeRoomCode ?? 'GRAND'}
        players={vsClashPreview?.players ?? []}
        myUid={profile?.uid}
        onDismiss={() => setVsClashPreview(null)}
      />

      {/* Compact Sticky Top Header (shrink-0, NEVER clips top edge on 1280x720 / 1366x768) */}
      <header className="shrink-0 z-10 border-b border-amber-400/25 bg-gradient-to-r from-[#0a1226]/98 via-[#15112c]/98 to-[#0a1226]/98 px-4 sm:px-6 pt-3 pb-2.5 shadow-[0_8px_28px_rgba(0,0,0,0.6)]">
        <div className="mx-auto w-full max-w-[1440px] flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0 flex flex-col gap-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 border border-amber-400/45 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-widest max-sm:tracking-wide text-amber-300 whitespace-nowrap">
                <Crown className="w-3 h-3 text-amber-300 shrink-0" />
                <span>{t('ranked.seasonBadge')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200 whitespace-nowrap">
                <Radio className="w-3 h-3 text-emerald-400 shrink-0" />
                <span>
                  {rtState.onlinePlayers > 1
                    ? isEn
                      ? `${rtState.onlinePlayers} Online · ${onlineCaptainsCount} Ready to Squad`
                      : `${rtState.onlinePlayers} Trực tuyến · ${onlineCaptainsCount} Bạn sẵn sàng`
                    : isEn
                      ? 'Server online'
                      : 'Máy chủ đang mở'}
                </span>
              </span>
            </div>
            <h1 className="font-display text-lg sm:text-xl font-black tracking-wide text-white uppercase leading-tight">
              {t('ranked.title')}
            </h1>
          </div>

          {/* Right Header Actions: Interactive Ranked Guide + Rank Road + Season Rewards */}
          <div className="flex flex-wrap items-center gap-2 max-sm:gap-1.5 max-w-full sm:shrink-0">
            <button
              type="button"
              data-testid="open-ranked-guide-btn"
              onClick={() => setRankedTourOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/55 bg-amber-500/15 hover:bg-amber-400 hover:text-stone-950 text-amber-200 px-3 py-2 max-sm:px-2.5 max-sm:py-1.5 text-xs font-black transition-all cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Ranked Guide' : 'Hướng Dẫn Đấu Hạng'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('RANK_ROAD')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/90 bg-[#0b1328] hover:border-amber-400/70 hover:text-amber-200 text-slate-200 px-3 py-2 max-sm:px-2.5 max-sm:py-1.5 text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>{isEn ? 'Rank Road' : 'Hải Trình Các Hạng'}</span>
            </button>
            <button
              type="button"
              data-testid="ranked-open-board-btn"
              onClick={() => setActiveView('LEADERBOARD')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-300/50 bg-cyan-500/10 hover:bg-cyan-300 hover:text-stone-950 text-cyan-100 px-3 py-2 max-sm:px-2.5 max-sm:py-1.5 text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap"
            >
              <Trophy className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Leaderboards' : 'Bảng Xếp Hạng'}</span>
            </button>

            <button
              type="button"
              data-testid="ranked-open-rewards-btn"
              onClick={() => setActiveView('RANK_REWARDS')}
              className="inline-flex items-center gap-2 rounded-xl border border-amber-300/75 bg-gradient-to-r from-amber-500/20 via-amber-400/15 to-orange-500/20 hover:from-amber-400 hover:to-orange-400 text-amber-200 hover:text-stone-950 px-3.5 py-2 text-xs font-black transition-all shadow cursor-pointer whitespace-nowrap"
            >
              <Gift className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Rank chests' : 'Rương hạng'}</span>
              {chestsReady > 0 && (
                <b className="grid min-w-[18px] place-items-center rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] leading-none text-white">{chestsReady}</b>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Clean Scrollable Body — Balanced 2-Column Layout with generous bottom padding */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 pt-3.5 pb-6">
        <div className="mx-auto w-full max-w-[1440px] flex flex-col gap-3.5">
          {/* Non-blocking Hub Feedback Banner */}
          {hubFeedback && activeView === 'HUB' && (
            <div
              className={`rounded-xl border px-4 py-2 text-xs font-bold flex items-center justify-between gap-2 ${
                hubFeedback.tone === 'emerald'
                  ? 'border-emerald-400/60 bg-emerald-950/60 text-emerald-200'
                  : hubFeedback.tone === 'amber'
                    ? 'border-amber-400/60 bg-amber-950/60 text-amber-200'
                    : 'border-rose-400/60 bg-rose-950/60 text-rose-200'
              }`}
            >
              <span>{hubFeedback.text}</span>
              <button
                type="button"
                onClick={() => setHubFeedback(null)}
                aria-label={isEn ? 'Dismiss notice' : 'Đóng thông báo'}
                className="p-0.5 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Compact Visual Skill & Strategy Pillar Strip (4 Glossy Icon Tiles) */}
          <div
            data-testid="ranked-tactical-pillars-strip"
            className="grid grid-cols-2 lg:grid-cols-4 gap-2"
          >
            {RANKED_TACTICAL_PILLARS.map((pillar) => (
              <div
                key={pillar.id}
                className={`relative overflow-hidden rounded-xl border ${pillar.borderClass} bg-gradient-to-br ${pillar.glowBg} px-3 py-2 flex items-center gap-2.5 shadow-[0_6px_18px_rgba(0,0,0,0.45)]`}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent"
                />
                <span
                  aria-hidden="true"
                  className={`h-8 w-8 rounded-lg border ${pillar.iconBg} flex items-center justify-center text-base leading-none shrink-0 shadow-inner`}
                >
                  {pillar.icon}
                </span>
                <div className="min-w-0">
                  <div className={`font-display text-xs font-black tracking-wide truncate ${pillar.titleClass}`}>
                    {isEn ? pillar.titleEn : pillar.titleVi}
                  </div>
                  <div className="text-[10px] font-semibold text-slate-300 truncate leading-snug">
                    {isEn ? pillar.subEn : pillar.subVi}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Balanced 2-Column Grid: Left 6 Cols Animated Rank Crest Showcase | Right 6 Cols Modes + Room Code Join + Launch CTAs */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start min-w-0">
            {/* LEFT PEDESTAL (6 COLS): Interactive Animated Rank Crest + 6-Star Constellation + 6-Shard Bar + Haki Shield */}
            <section
              className="lg:col-span-6 min-w-0 relative overflow-hidden rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-3.5 shadow-[0_18px_46px_rgba(0,0,0,0.72)]"
              style={{
                borderColor: `${currentRank.accentHex}75`,
                background: `radial-gradient(circle at 50% 16%, ${currentRank.accentHex}30 0%, #0b1224 52%, #060913 100%)`,
              }}
            >
              {/* Ambient Haki Aura */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-14 left-1/2 h-[25rem] w-[33rem] max-w-full -translate-x-1/2 rank-pulse-glow"
                style={{ background: `radial-gradient(closest-side, ${currentRank.accentHex}4d, ${currentRank.accentHex}1f 45%, transparent)` }}
              />

              {/* The emblems in 3D; the player's own comes first */}
              <div className="relative flex flex-col items-center text-center">
                <RankShowcase3D
                  rank={currentRank}
                  topPlace={topPlace}
                  isEn={isEn}
                  height="clamp(250px, 40vh, 380px)"
                  ownTitle={
                    gatedProgress.yonkoBountyGateBlocked
                      ? isEn
                        ? gatedProgress.tier.titleEn
                        : gatedProgress.tier.titleVi
                      : gatedProgress.pirateKingBountyGateBlocked
                        ? isEn
                          ? 'Emperor of the Sea'
                          : 'Tứ Hoàng'
                        : undefined
                  }
                />
                <button
                  type="button"
                  data-testid="ranked-crest-open-road-btn"
                  onClick={() => setActiveView('RANK_ROAD')}
                  className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-amber-300/75 bg-gradient-to-r from-amber-500/25 via-amber-400/20 to-amber-500/25 px-3.5 py-1 text-[11px] font-black text-amber-200 transition-all hover:from-amber-400 hover:to-orange-400 hover:text-stone-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'Rank Road: steps, rules & rewards →' : 'Hải trình: các bước, luật & phần thưởng →'}</span>
                </button>

                {gatedProgress.yonkoBountyGateBlocked && (
                  <div className="mt-1.5 rounded-xl border border-orange-400/60 bg-orange-950/70 px-3 py-1 text-[11px] font-bold text-orange-200">
                    {isEn
                      ? `The title Yonko needs a bounty above 3B ฿ (${formatBountyCompact(gatedProgress.yonkoBountyNeeded, 'en')} to go).`
                      : `Danh xưng Tứ Hoàng cần truy nã trên 3 Tỷ ฿ (còn thiếu ${formatBountyCompact(gatedProgress.yonkoBountyNeeded, 'vi')}).`}
                  </div>
                )}

                {gatedProgress.pirateKingBountyGateBlocked && (
                  <div className="mt-1.5 rounded-xl border border-amber-400/65 bg-amber-950/70 px-3 py-1 text-[11px] font-bold text-amber-200">
                    {isEn
                      ? `The title Pirate King needs a bounty above 6B ฿ (${formatBountyCompact(gatedProgress.pirateKingBountyNeeded ?? 0, 'en')} to go).`
                      : `Danh xưng Vua Hải Tặc cần truy nã trên 6 Tỷ ฿ (còn thiếu ${formatBountyCompact(gatedProgress.pirateKingBountyNeeded ?? 0, 'vi')}).`}
                  </div>
                )}
              </div>

              {/* 6-Star Constellation & Mode-Weighted Star Shards Panel */}
              <div
                data-testid="ranked-star-socket-bar"
                className="relative min-w-0 rounded-2xl border border-amber-400/40 bg-gradient-to-b from-[#101930]/95 to-[#070c18]/95 p-3.5 space-y-2.5 shadow-inner"
              >
                {/* 6 Sculpted Star Sockets Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                  <span className="uppercase tracking-wider text-amber-200 flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{isEn ? `${rankName} stars` : `Sao ${rankName}`}</span>
                  </span>
                  <span className="font-mono text-xs font-black text-amber-300">{getRankStarsText(currentRank)}</span>
                </div>

                <div className="text-center text-[11px] font-semibold text-slate-300">
                  {currentRank.isWorldKing ? (
                    isEn ? (
                      'You are the World King. Legend stars have no limit.'
                    ) : (
                      'Bạn là Vua Thế Giới. Sao Huyền Thoại không có giới hạn.'
                    )
                  ) : (
                    <span>
                      {isEn ? '' : 'Thêm '}
                      <strong className="text-amber-300">{starsToNextRank} ★</strong>
                      {isEn ? ' more to become ' : ' nữa để lên '}
                      <strong className="text-white">{nextRankName}</strong>
                    </span>
                  )}
                </div>

                {/* 6-Segment Star Shard Bar */}
                <div
                  data-testid="ranked-star-shard-bar"
                  className="pt-2.5 border-t border-white/10 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold text-cyan-200 flex items-center gap-1.5">
                      <StarShardCrestSvg active sizePx={15} />
                      <span>
                        {isEn
                          ? `Star Shards: ${currentRank.starShards} / ${currentRank.shardsPerStar} → +1 ★`
                          : `Ấn Chiến Công: ${currentRank.starShards} / ${currentRank.shardsPerStar} Ấn → +1 ★`}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] font-bold text-amber-200">
                      {isEn
                        ? `${shardsNeededForNextStar} more Shard(s) for +1 ★`
                        : `Còn ${shardsNeededForNextStar} Ấn nữa nổ +1 ★`}
                    </span>
                  </div>

                  <div className="grid grid-cols-6 gap-1.5">
                    {Array.from({ length: currentRank.shardsPerStar }).map((_, sIdx) => {
                      const filled = sIdx < currentRank.starShards;
                      return (
                        <div
                          key={sIdx}
                          className={`h-2.5 rounded-md border transition-all ${
                            filled
                              ? 'border-amber-200 bg-gradient-to-r from-amber-400 to-yellow-300 shadow-[0_0_10px_rgba(251,191,36,0.55)]'
                              : 'border-slate-700/90 bg-slate-950'
                          }`}
                        />
                      );
                    })}
                  </div>

                  {/* 4 Mode-Weighted Climb Rule Pills */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {(
                      [
                        {
                          mode: 'RANKED_1V1' as const,
                          textVi: `1v1 (3 Tướng): ${getModeWinsPerStar('RANKED_1V1')} thắng = +1 ★ (+${getModeWinShards('RANKED_1V1')} Ấn)`,
                          textEn: `1v1 (3 Heroes): ${getModeWinsPerStar('RANKED_1V1')} Wins = +1 ★ (+${getModeWinShards('RANKED_1V1')})`,
                        },
                        {
                          mode: 'RANKED_1V1_TEAM_RELAY' as const,
                          textVi: `1v1 Phòng 3N: ${getModeWinsPerStar('RANKED_1V1_TEAM_RELAY')} thắng = +1 ★ (+${getModeWinShards('RANKED_1V1_TEAM_RELAY')} Ấn)`,
                          textEn: `1v1 3P Tag: ${getModeWinsPerStar('RANKED_1V1_TEAM_RELAY')} Wins = +1 ★ (+${getModeWinShards('RANKED_1V1_TEAM_RELAY')})`,
                        },
                        {
                          mode: 'TREASURE_RUSH_2V2' as const,
                          textVi: `2vs2: ${getModeWinsPerStar('TREASURE_RUSH_2V2')} thắng = +1 ★ (+${getModeWinShards('TREASURE_RUSH_2V2')} Ấn)`,
                          textEn: `2vs2: ${getModeWinsPerStar('TREASURE_RUSH_2V2')} Wins = +1 ★ (+${getModeWinShards('TREASURE_RUSH_2V2')})`,
                        },
                        {
                          mode: 'RANKED_3V3' as const,
                          textVi: `5vs5: ${getModeWinsPerStar('RANKED_3V3')} thắng = +1 ★ (+${getModeWinShards('RANKED_3V3')} Ấn)`,
                          textEn: `5vs5: ${getModeWinsPerStar('RANKED_3V3')} Win = +1 ★ (+${getModeWinShards('RANKED_3V3')})`,
                        },
                      ] as const
                    ).map((pill) => {
                      const active = selectedLadderQueue === pill.mode;
                      return (
                        <div
                          key={pill.mode}
                          className={`rounded-lg border px-2 py-1 text-[10.5px] font-bold leading-snug text-center ${
                            active
                              ? 'border-amber-400/75 bg-amber-500/15 text-amber-100'
                              : 'border-slate-800 bg-[#080d1a] text-slate-300'
                          }`}
                        >
                          {isEn ? pill.textEn : pill.textVi}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Compact Haki Protection Shield (Bravery RP) Meter */}
              <div
                data-testid="ranked-bravery-rp-panel"
                className="rounded-2xl border border-cyan-400/35 bg-[#070d1b] px-3.5 py-2.5 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-black uppercase tracking-wide text-cyan-200 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-cyan-300 shrink-0" />
                    <span>
                      {isEn
                        ? 'Haki Protection Shield (Bravery RP)'
                        : 'Khiên Bảo Hộ Bá Khí · Điểm Tinh Anh RP'}
                    </span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-black border ${
                        currentRank.shieldReady
                          ? 'border-emerald-400/75 bg-emerald-500/20 text-emerald-200'
                          : 'border-slate-700 bg-slate-900 text-slate-300'
                      }`}
                    >
                      {currentRank.shieldReady
                        ? isEn
                          ? 'SHIELD READY'
                          : 'KHIÊN ĐANG BẬT'
                        : isEn
                          ? `Shield at ${BRAVERY_SHIELD_COST} RP`
                          : `Đủ ${BRAVERY_SHIELD_COST} RP bật Khiên`}
                    </span>
                    <span className="font-mono text-xs font-black text-amber-300 tabular-nums">
                      {currentRank.braveryRp} / {BRAVERY_SHIELD_COST} RP
                    </span>
                  </div>
                </div>

                <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-950 border border-slate-700">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(100, Math.max(0, currentRank.braveryRp))}%`,
                      background: currentRank.shieldReady
                        ? 'linear-gradient(90deg, #06b6d4 0%, #10b981 60%, #fbbf24 100%)'
                        : 'linear-gradient(90deg, #0284c7 0%, #38bdf8 100%)',
                    }}
                  />
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 w-0.5 bg-white/85"
                    style={{ left: `${BRAVERY_SHIELD_COST}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
                  <span>
                    {isEn
                      ? `60 RP = Block Star loss · ${BRAVERY_RP_MAX} RP = +1 Bonus Shard`
                      : `60 RP thua không mất Ấn/Sao · ${BRAVERY_RP_MAX} RP thưởng +1 Ấn`}
                  </span>
                  <span className="font-semibold text-cyan-300">
                    {isEn
                      ? `MVP +${MVP_BONUS_BRAVERY_RP} RP · S-Rank +${S_GRADE_BONUS_BRAVERY_RP} RP`
                      : `MVP +${MVP_BONUS_BRAVERY_RP} RP · Hạng S +${S_GRADE_BONUS_BRAVERY_RP} RP`}
                  </span>
                </div>
              </div>

              {/* 6 Canon One Piece Bounty Tiers & Ranked Stat-Based +Beri Panel */}
              <div
                data-testid="ranked-canon-bounty-tiers-panel"
                className="rounded-2xl border border-amber-400/35 bg-[#070d1b] px-3.5 py-2.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-black uppercase tracking-wide text-amber-200 flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>
                      {isEn
                        ? `Wanted Bounty: ${formatBountyCompact(playerBounty, 'en')} (${playerBountyTier.titleEn})`
                        : `Truy Nã: ${formatBountyCompact(playerBounty, 'vi')} (${playerBountyTier.titleVi})`}
                    </span>
                  </span>
                  <span className="text-[10.5px] font-bold text-emerald-300">
                    {isEn
                      ? 'Every Match: +2.2M → +85M+ ฿ by Stat Score'
                      : 'Đấu xong luôn +2.2M → +85M+ ฿ tùy Điểm Chỉ Số'}
                  </span>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1">
                  {BOUNTY_RANK_TIERS.map((tier) => {
                    const isCurrent = tier.id === playerBountyTier.id;
                    const reached = playerBounty >= tier.minBounty;
                    return (
                      <div
                        key={tier.id}
                        className={`rounded-lg border px-1.5 py-1 text-center min-w-0 ${
                          isCurrent
                            ? 'border-amber-300 bg-amber-500/15'
                            : reached
                              ? 'border-slate-700 bg-[#0d162c]'
                              : 'border-slate-800/80 bg-[#050912] opacity-65'
                        }`}
                      >
                        <div
                          className="text-[10px] font-black truncate"
                          style={{ color: tier.accentHex }}
                        >
                          {isEn ? tier.titleEn : tier.titleVi}
                        </div>
                        <div className="font-mono text-[9px] text-slate-300 truncate">
                          {isEn ? tier.rangeLabelEn : tier.rangeLabelVi}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* RIGHT COMMAND STAGE (6 COLS): 3 Ranked Mode Cards + Join Room by Code + Stats & Launch CTAs */}
            <section className="lg:col-span-6 min-w-0 flex flex-col gap-3.5">
              {/* 3 Ranked Mode Cards */}
              <div className="rounded-2xl border border-slate-800 bg-[#080e1d] p-3.5 space-y-2.5 shadow-xl">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-sm sm:text-base font-black text-white uppercase tracking-wide flex items-center gap-2">
                    <Swords className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>
                      {isEn ? 'Select Ranked Battle Mode' : 'Chọn Chế Độ Đấu Hạng'}
                    </span>
                  </h2>
                  <span className="text-[11px] font-semibold text-slate-400">
                    {isEn ? `${RANKED_MODE_SPECS.length} separate ranks` : `${RANKED_MODE_SPECS.length} bảng rank độc lập`}
                  </span>
                </div>

                <div className="space-y-2">
                  {RANKED_MODE_SPECS.map((mode) => {
                    const ModeIcon = mode.Icon;
                    const qRp = rankedMap[mode.id];
                    const qRank = resolveExtendedRankInfo(qRp);
                    const isSelected = selectedLadderQueue === mode.id;
                    const modeVisual = RANKED_MODE_VISUAL_ART[mode.id];

                    return (
                      <div
                        key={mode.id}
                        role="button"
                        tabIndex={0}
                        data-testid={`ranked-mode-card-${mode.id}`}
                        title={fillKeys(isEn ? mode.tacticalSummaryEn : mode.tacticalSummaryVi, isEn)}
                        onClick={() => setSelectedLadderQueue(mode.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedLadderQueue(mode.id);
                          }
                        }}
                        className={`group relative overflow-hidden rounded-xl border px-3.5 py-2.5 transition-all cursor-pointer ${
                          isSelected
                            ? `${mode.borderClass} ring-2 ring-amber-300/70 shadow-[0_10px_26px_rgba(245,158,11,0.24)]`
                            : 'border-slate-800 bg-[#060a15] hover:border-amber-400/55'
                        }`}
                      >
                        {/* Arena Map Artwork Background Strip */}
                        <img
                          src={modeVisual.mapUrl}
                          alt={isEn ? mode.shortLabelEn : mode.shortLabelVi}
                          loading="lazy"
                          className={`pointer-events-none absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                            isSelected ? 'opacity-45' : 'opacity-28 group-hover:opacity-40'
                          }`}
                        />
                        <div
                          className={`pointer-events-none absolute inset-0 ${
                            isSelected
                              ? 'bg-gradient-to-r from-[#070d1d]/95 via-[#091229]/75 to-[#060b18]/88'
                              : 'bg-gradient-to-r from-[#060a16]/96 via-[#080e1f]/82 to-[#050914]/92'
                          }`}
                        />

                        <div className="relative z-10 flex items-center justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 rounded-md bg-slate-950/85 border border-amber-400/40 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-300">
                                <ModeIcon className="w-3 h-3 shrink-0" />
                                <span>{isEn ? mode.durationBadgeEn : mode.durationBadgeVi}</span>
                              </span>
                              {qRank.shieldReady && (
                                <span className="inline-flex items-center gap-0.5 rounded-full border border-cyan-400/55 bg-cyan-500/25 px-1.5 py-0.5 text-[9px] font-black text-cyan-100">
                                  <Shield className="w-2.5 h-2.5" />
                                  {isEn ? 'SHIELD' : 'KHIÊN'}
                                </span>
                              )}
                            </div>

                            <div className="font-display text-[15px] sm:text-base font-black text-white leading-tight drop-shadow">
                              {isEn ? mode.cardHeadlineEn : mode.cardHeadlineVi}
                            </div>

                            {/* Compact Visual Feature Pills instead of prose paragraph */}
                            <div className="flex flex-wrap items-center gap-1">
                              {(isEn ? modeVisual.pillsEn : modeVisual.pillsVi).map((pillText) => (
                                <span
                                  key={pillText}
                                  className="rounded-md border border-white/15 bg-slate-950/80 px-2 py-0.5 text-[10px] font-bold text-slate-200 whitespace-nowrap"
                                >
                                  {fillKeys(pillText, isEn)}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className="flex w-[104px] flex-col items-center gap-0.5 shrink-0">
                            <RankEmblem rp={qRp} topPlace={topPlaceIn(mode.id)} size="md" isEn={isEn} />
                            <RankName rp={qRp} topPlace={topPlaceIn(mode.id)} isEn={isEn} px={13} sub="stars" />
                            <span className="font-mono text-[10px] font-semibold text-cyan-300 whitespace-nowrap">
                              {qRank.starShards}/{qRank.shardsPerStar}{' '}
                              {isEn ? 'Shards' : 'Ấn'}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Prominent Direct "Nhập Mã Vào Phòng / Join Room by Code" Panel */}
              <div className="rounded-2xl border border-cyan-400/45 bg-gradient-to-r from-[#07182a] via-[#0c142a] to-[#0a1326] p-3.5 space-y-2 shadow-[0_10px_28px_rgba(6,182,212,0.14)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="ranked-join-room-code-field"
                    className="font-display text-sm font-black uppercase tracking-wide text-cyan-200 flex items-center gap-1.5"
                  >
                    <KeyRound className="w-4 h-4 text-cyan-300 shrink-0" />
                    <span>
                      {isEn ? 'Join Room by Code' : 'Nhập Mã Vào Phòng Chờ'}
                    </span>
                  </label>
                  <span className="text-[10.5px] font-semibold text-slate-300">
                    {isEn ? 'Instant Squad / Private Entry' : 'Vào thẳng phòng bạn bè'}
                  </span>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleJoinPrivateRoomCode(joinCodeInput);
                  }}
                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
                >
                  <div className="relative flex-1 flex items-center rounded-xl border border-cyan-400/45 focus-within:border-amber-300 bg-[#050a14] px-3 py-2 transition-colors">
                    <LogIn className="w-4 h-4 text-cyan-300 mr-2 shrink-0" />
                    <input
                      id="ranked-join-room-code-field"
                      type="text"
                      data-testid="ranked-join-room-code-input"
                      value={joinCodeInput}
                      onChange={(e) => {
                        setJoinCodeInput(e.target.value.toUpperCase());
                        if (joinRoomFeedback?.tone === 'rose') {
                          setJoinRoomFeedback(null);
                        }
                      }}
                      maxLength={14}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder={
                        isEn
                          ? 'Enter Room Code (e.g. A7K92P)'
                          : 'Nhập Mã Phòng (VD: A7K92P)'
                      }
                      className="w-full min-w-0 bg-transparent font-mono text-sm font-black uppercase tracking-widest text-amber-200 placeholder:font-sans placeholder:text-xs placeholder:font-medium placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-500 focus:outline-none"
                    />
                    {joinCodeInput.length > 0 && !joiningRoomCode && (
                      <button
                        type="button"
                        onClick={() => {
                          setJoinCodeInput('');
                          setJoinRoomFeedback(null);
                        }}
                        aria-label={isEn ? 'Clear room code' : 'Xóa mã phòng'}
                        className="p-0.5 text-slate-400 hover:text-white cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <button
                    type="submit"
                    data-testid="ranked-join-room-code-btn"
                    disabled={Boolean(joiningRoomCode)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-400 hover:from-cyan-300 hover:to-indigo-300 disabled:opacity-65 text-slate-950 font-display text-sm font-black uppercase tracking-wider px-5 py-2.5 shadow-[0_6px_20px_rgba(34,211,238,0.35)] transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {joiningRoomCode ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        <span>{isEn ? 'Joining...' : 'Đang vào...'}</span>
                      </>
                    ) : (
                      <>
                        <ArrowRight className="w-4 h-4 shrink-0" />
                        <span>{isEn ? 'Join Room' : 'Vào Phòng'}</span>
                      </>
                    )}
                  </button>
                </form>

                {joinRoomFeedback && (
                  <div
                    role="status"
                    className={`rounded-lg border px-3 py-1.5 text-[11.5px] font-bold flex items-center justify-between gap-2 ${
                      joinRoomFeedback.tone === 'rose'
                        ? 'border-rose-400/60 bg-rose-950/65 text-rose-200'
                        : joinRoomFeedback.tone === 'emerald'
                          ? 'border-emerald-400/60 bg-emerald-950/65 text-emerald-200'
                          : 'border-cyan-400/60 bg-cyan-950/65 text-cyan-100'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      {joinRoomFeedback.tone === 'connecting' && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      )}
                      <span>{joinRoomFeedback.text}</span>
                    </span>
                    {joinRoomFeedback.tone !== 'connecting' && (
                      <button
                        type="button"
                        onClick={() => setJoinRoomFeedback(null)}
                        aria-label={isEn ? 'Close' : 'Đóng'}
                        className="p-0.5 text-slate-300 hover:text-white cursor-pointer shrink-0"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Season Combat Record + Ship Shortcut + Primary Action Dock */}
              <div className="rounded-2xl border border-amber-400/35 bg-[#080e1d] p-3.5 space-y-3 shadow-xl">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl border border-slate-800 bg-[#060a14] py-2 px-2">
                    <div className="text-[10px] font-bold uppercase text-slate-400">
                      {t('ranked.winLoss')}
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-black text-white">
                      {wins} / {losses}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#060a14] py-2 px-2">
                    <div className="text-[10px] font-bold uppercase text-slate-400">
                      {t('ranked.winRate')}
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-black text-emerald-300">
                      {winRatePct}%
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-[#060a14] py-2 px-2">
                    <div className="text-[10px] font-bold uppercase text-slate-400">
                      {t('ranked.streak')}
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-black text-amber-300 inline-flex items-center justify-center gap-1">
                      <Flame className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                      <span>{winStreak}</span>
                      {nextStreakBonusRp > 0 && (
                        <span className="text-[10px] text-orange-300">
                          (+{nextStreakBonusRp})
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Visual 3D Ship Dockyard Shortcut with Equipped Ship Artwork Thumbnail */}
                {(() => {
                  const shipState = resolveProfileShipState(profile);
                  const eqShip =
                    SHIPS_CATALOG[shipState.equippedShipId] ??
                    SHIPS_CATALOG[DEFAULT_STARTER_SHIP_ID];
                  const eqLv = shipState.shipLevels[eqShip.id] ?? 1;
                  return (
                    <div className="rounded-xl border border-amber-400/35 bg-[#071124] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className="relative w-14 h-9 rounded-lg overflow-hidden border border-amber-300/65 bg-slate-950 shrink-0 shadow">
                          <img
                            src={resolveShipArtworkPath(eqShip)}
                            alt={eqShip.name}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-xs font-black text-white truncate">
                            <span>{eqShip.name}</span>
                            <span className="font-mono text-[10px] text-cyan-300">Lv.{eqLv}</span>
                          </div>
                          <div className="text-[10.5px] text-slate-400 truncate">
                            {isEn
                              ? 'Flagship Draft (20s) after Hero Pick'
                              : 'Bầu Chiến Hạm (20s) sau Khóa Tướng'}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid="ranked-open-ship-dock-btn"
                        onClick={handleTriggerShipDock}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/70 bg-amber-400/20 hover:bg-amber-400 hover:text-stone-950 px-3 py-1.5 text-[11px] font-black text-amber-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Anchor className="w-3.5 h-3.5 shrink-0" />
                        <span>{isEn ? '3D Ship Dockyard' : 'Xưởng Thuyền 3D'}</span>
                      </button>
                    </div>
                  );
                })()}

                {/* Primary Launch CTAs: Find Ranked Match + Create Room & Waiting Seats (Zero Truncation!) */}
                <div className="space-y-2">
                  <button
                    type="button"
                    data-testid="ranked-find-match-btn"
                    onClick={() => onJoinOnlineQueue(selectedLadderQueue)}
                    className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-stone-950 font-display text-sm sm:text-base font-black uppercase tracking-wider shadow-[0_8px_28px_rgba(245,158,11,0.42)] transition-transform active:scale-[0.99] cursor-pointer"
                  >
                    <Zap className="w-4 h-4 shrink-0" />
                    <span>
                      {isEn
                        ? `Find Ranked Match Now (${selectedModeSpec.shortLabelEn})`
                        : `Tìm Trận Đấu Hạng Ngay (${selectedModeSpec.shortLabelVi})`}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="ranked-open-waiting-room-btn"
                    onClick={() => handleOpenWaitingRoom(selectedLadderQueue)}
                    className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-cyan-400/75 bg-gradient-to-r from-[#092033] via-[#101c3a] to-[#191338] hover:border-amber-300 hover:brightness-115 text-cyan-100 font-display text-sm sm:text-base font-black uppercase tracking-wider shadow-lg transition-transform active:scale-[0.99] cursor-pointer"
                  >
                    <Users className="w-4 h-4 text-cyan-300 shrink-0" />
                    <span>
                      {isEn
                        ? activeRoomCode
                          ? `Return to Waiting Room (#${activeRoomCode})`
                          : `Create Room & Waiting Seats (${selectedModeSpec.waitingSeatsCount} Seats)`
                        : activeRoomCode
                          ? `Mở Lại Phòng Chờ (#${activeRoomCode})`
                          : 'Tạo Phòng & Ghép Ghế Chờ'}
                    </span>
                    <ArrowRight className="w-4 h-4 text-amber-300 shrink-0" />
                  </button>
                </div>

                {/* Quick Navigation Links Strip */}
                <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setActiveView('RANK_ROAD')}
                    className="inline-flex items-center gap-1 font-bold text-amber-300 hover:text-amber-200 cursor-pointer whitespace-nowrap"
                  >
                    <Award className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isEn ? 'Explore 6-Tier Rank Road →' : 'Xem Dãy 6 Đại Bậc & Mốc Sao →'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveView('RANK_REWARDS')}
                    className="inline-flex items-center gap-1 font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isEn ? 'Star chests, 6 to 180 stars →' : 'Rương mốc 6 đến 180 sao →'}
                    </span>
                  </button>
                </div>

                {profile?.isGuest !== false && (
                  <p className="text-[11px] text-center text-amber-300/90 flex items-center justify-center gap-1">
                    <Check className="w-3 h-3 shrink-0" />
                    <span>{t('ranked.loginHint')}</span>
                  </p>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>

      <SpotlightFeatureTour
        open={rankedTourOpen && activeView === 'HUB'}
        scope="RANKED"
        onClose={() => setRankedTourOpen(false)}
      />
    </div>
  );
};
