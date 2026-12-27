import { PlayerTag } from './TeamChat';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  ArrowLeft,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Crown,
  Info,
  Link2,
  Lock,
  MapPin,
  MessageSquare,
  Radio,
  RefreshCw,
  Send,
  ShieldCheck,
  Skull,
  Swords,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import {
  normalizeOnlineQueueMode,
  type FriendPresenceStatus,
  type MatchSlot,
  type OnlineQueueMode,
  type PrivateRoomParticipant,
  type PrivateRoomState,
  type RoomShipChatMessage,
  type SocialCaptainEntry,
} from '../../shared/protocol';
import {
  MOBA_MAP_THEMES,
} from '../../shared/combatConstants';
import {
  FIGHTER_CATALOG,
  type FighterId,
} from '../../shared/economyCatalog';
import {
  DEFAULT_STARTER_SHIP_ID,
  SHIPS_CATALOG,
  buildSortedTeamShipPool,
  clampShipLevel,
  isValidShipId,
  type ShipId,
} from '../../shared/shipsCatalog';
import {
  liveOpsClient,
  type ClientUserProfile,
  type RealtimeStateSnapshot,
} from '../network/LiveOpsClient';
import {
  getLocalizedShipName,
} from '../i18n/catalogLocalization';
import { fillKeys } from '../game/GameSettings';
import { FighterEmblem } from './FighterEmblem';
import { TeamVoiceChatWidget } from './TeamVoiceChatWidget';
import { WaitingRoomStage } from './WaitingRoomStage';

export interface CasualRoomPageProps {
  /** Active display language (`'vi'` or `'en'`) */
  lang: 'vi' | 'en';
  /** Active private room payload */
  room: PrivateRoomState;
  /** Optional full realtime state snapshot (used for queue telemetry, ping, fallback participants & draft yield) */
  rtState?: RealtimeStateSnapshot;
  /** Signed-in user profile */
  profile: ClientUserProfile | null;
  /** Local player's currently selected active hero */
  selectedFighterId?: FighterId;
  /** Local player's 3-hero relay squad (displayed in 1vs1 3-Hero Relay mode) */
  selectedSquadIds?: [FighterId, FighterId, FighterId];
  /** Leave current private room and return to the lobby */
  onLeaveRoom: () => void;
  /** Switch room mode (host-only before match starts) */
  onSwitchMode: (mode: OnlineQueueMode) => void;
  /** Join another private room directly using its room code */
  onJoinRoomByCode?: (roomCode: string) => void;
  /** Open the Friends Hub modal for 1-click room invites */
  onOpenFriendsInvite: () => void;
  /** Open the full Hero Roster / Loadout selector */
  onOpenHeroSelect?: () => void;
  /** Quick-switch the local player's active fighter from the room strip */
  onSelectFighter?: (fighterId: FighterId) => void;
  /** Open the Ship Dock / Hangar modal */
  onOpenShipDock?: () => void;
  /** Look for online players; free seats become bots when nobody is found */
  onStartMatch: () => void;
  /** Optional callback to cancel active online matchmaking queue */
  onCancelMatchmaking?: () => void;
  /** Optional pre-fetched friend/captain list; if omitted, fetches online captains automatically */
  onlineFriends?: SocialCaptainEntry[];
  /** Optional handler to invite a specific captain into the room */
  onInviteFriend?: (captain: SocialCaptainEntry) => Promise<void> | void;
  /** Optional toast callback supplied by parent screen */
  onNotify?: (message: string, tone?: 'emerald' | 'amber' | 'rose') => void;
}

interface SlotDefinition {
  slot: MatchSlot;
  team: 1 | 2;
  roleVi: string;
  roleEn: string;
}

interface ModeRuleBullet {
  labelVi: string;
  labelEn: string;
  highlight?: boolean;
}

interface CasualModeMeta {
  id: OnlineQueueMode;
  tabLabelVi: string;
  tabLabelEn: string;
  titleVi: string;
  titleEn: string;
  shortTagVi: string;
  shortTagEn: string;
  subtitleVi: string;
  subtitleEn: string;
  timeBadgeVi: string;
  timeBadgeEn: string;
  backdropImage: string;
  accentHex: string;
  pillClass: string;
  tabActiveClass: string;
  totalSlots: number;
  team1Slots: readonly SlotDefinition[];
  team2Slots: readonly SlotDefinition[];
  rules: readonly ModeRuleBullet[];
  Icon: React.ComponentType<{ className?: string }>;
}

export const SWITCHABLE_CASUAL_MODES: readonly OnlineQueueMode[] = [
  'RANKED_1V1',
  'RANKED_1V1_TEAM_RELAY',
  'TREASURE_RUSH_2V2',
  'RANKED_3V3',
] as const;

const MODE_META: Record<OnlineQueueMode, CasualModeMeta> = {
  RANKED_1V1: {
    id: 'RANKED_1V1',
    tabLabelVi: '1vs1 · 3 Tướng',
    tabLabelEn: '1v1 · 3 Heroes',
    titleVi: '1vs1 Luân Phiên 3 Tướng',
    titleEn: '1v1 · 3-Hero Relay Duel',
    shortTagVi: '1VS1 · 3 TƯỚNG',
    shortTagEn: '1V1 · 3 HEROES',
    subtitleVi: 'Mỗi người điều khiển 3 tướng khác nhau · Đổi tướng [{tag}]/[{tag_alt}] · Đánh tới khi hạ gục cả 3',
    subtitleEn: 'Each captain commands 3 distinct heroes · Tag-swap [{tag}]/[{tag_alt}] · Eliminate all 3 to win',
    timeBadgeVi: '∞ Không Giới Hạn Thời Gian',
    timeBadgeEn: '∞ Unlimited Time',
    backdropImage: '/assets/maps/map_dressrosa.jpg',
    accentHex: '#f59e0b',
    pillClass: 'border-amber-400/45 bg-amber-500/15 text-amber-200',
    tabActiveClass:
      'border-amber-300/80 bg-gradient-to-r from-amber-500/25 to-orange-500/20 text-amber-100 shadow-[0_0_20px_rgba(245,158,11,0.22)]',
    totalSlots: 2,
    team1Slots: [{ slot: 1, team: 1, roleVi: 'Đội Hình 3 Tướng', roleEn: '3-Hero Squad' }],
    team2Slots: [{ slot: 2, team: 2, roleVi: 'Đối Thủ 3 Tướng', roleEn: '3-Hero Rival' }],
    rules: [
      {
        labelVi: 'Không giới hạn thời gian (∞) — quyết chiến kỹ năng thuần túy đến tướng cuối cùng.',
        labelEn: 'Unlimited match timer (∞) — pure skill showdown until the final hero falls.',
        highlight: true,
      },
      {
        labelVi: 'Mỗi thuyền trưởng chọn đội hình 3 tướng khác nhau, nhấn [{tag}] hoặc [{tag_alt}] để luân phiên đổi tướng & né đòn.',
        labelEn: 'Pick 3 distinct fighters; press [{tag}] or [{tag_alt}] anytime to tag-swap and extend combos.',
      },
      {
        labelVi: 'Hỗ trợ Chiến Hạm riêng khi đầy 100% Nộ Thuyền.',
        labelEn: 'Personal Warship bombardment fires at 100% Ship Rage.',
      },
      {
        labelVi: 'Đấu Thường giao hữu — hoàn toàn KHÔNG cộng/trừ Sao hay Điểm Rank.',
        labelEn: 'Unranked casual room — zero Rank Stars or RP gained or lost.',
      },
    ],
    Icon: Swords,
  },
  RANKED_1V1_TEAM_RELAY: {
    id: 'RANKED_1V1_TEAM_RELAY',
    tabLabelVi: '1vs1 · 3 Người',
    tabLabelEn: '1v1 · 3 Players',
    titleVi: '1vs1 Phòng 3 Người',
    titleEn: '1v1 · 3-Player Team Relay',
    shortTagVi: 'LUÂN PHIÊN 3 NGƯỜI',
    shortTagEn: '3-PLAYER RELAY',
    subtitleVi: 'Mỗi đội 3 người thật thi đấu 1vs1 luân phiên · Xin vào sân [{tag}] · Đồng ý đổi người [{tag}]/[{tag_alt}]',
    subtitleEn: '3 players per team battle in live 1v1 relay · Ask to swap in [{tag}] · Accept a swap [{tag}]/[{tag_alt}]',
    timeBadgeVi: '∞ Không Giới Hạn Thời Gian',
    timeBadgeEn: '∞ Unlimited Time',
    backdropImage: '/assets/maps/map_onigashima.jpg',
    accentHex: '#38bdf8',
    pillClass: 'border-sky-400/45 bg-sky-500/15 text-sky-200',
    tabActiveClass:
      'border-sky-300/80 bg-gradient-to-r from-sky-500/25 to-cyan-500/20 text-sky-100 shadow-[0_0_20px_rgba(56,189,248,0.24)]',
    totalSlots: 6,
    team1Slots: [
      { slot: 1, team: 1, roleVi: 'Người Mở Màn', roleEn: 'Opener' },
      { slot: 2, team: 1, roleVi: 'Tiếp Sức', roleEn: 'Second Tag' },
      { slot: 3, team: 1, roleVi: 'Chốt Hạ', roleEn: 'Finisher' },
    ],
    team2Slots: [
      { slot: 4, team: 2, roleVi: 'Người Mở Màn', roleEn: 'Opener' },
      { slot: 5, team: 2, roleVi: 'Tiếp Sức', roleEn: 'Second Tag' },
      { slot: 6, team: 2, roleVi: 'Chốt Hạ', roleEn: 'Finisher' },
    ],
    rules: [
      {
        labelVi: 'Đấu 1vs1 luân phiên không giới hạn thời gian (∞) — đồng đội dự bị quan sát trực tiếp 3D.',
        labelEn: 'Unlimited-time 1v1 relay (∞) — benched teammates spectate live in 3D.',
        highlight: true,
      },
      {
        labelVi: 'Đồng đội dự bị bấm [{tag}] gửi tín hiệu xin vào sân; người đang đánh bấm [{tag}] (người #1) hoặc [{tag_alt}] (người #2) để trao tay tức thì!',
        labelEn: 'Bench players press [{tag}] to request tag-in; the active fighter presses [{tag}] (mate #1) or [{tag_alt}] (mate #2) to confirm dual handoff!',
        highlight: true,
      },
      {
        labelVi: 'Tự động ra sân kế tiếp khi người đang đánh bị KO — bầu chọn chung 1 Chiến Hạm Đội.',
        labelEn: 'Automatic relay entry on KO — vote together for 1 shared Team Flagship.',
      },
      {
        labelVi: 'Chỗ trống có thể mời bạn, ghép người online hoặc tự lấp Bot thông minh.',
        labelEn: 'Open seats can invite friends, matchmake online, or auto-fill with AI bots.',
      },
    ],
    Icon: RefreshCw,
  },
  TREASURE_RUSH_2V2: {
    id: 'TREASURE_RUSH_2V2',
    tabLabelVi: '2vs2 Kho Báu',
    tabLabelEn: '2v2 Treasure',
    titleVi: '2vs2 Treasure Rush',
    titleEn: '2v2 Treasure Rush',
    shortTagVi: '2VS2 · KHO BÁU',
    shortTagEn: '2V2 · TREASURE',
    subtitleVi: 'Phá pháo đài địch để thắng · Chiếm 3 điểm Kho Báu A · B · C để đội mạnh hơn',
    subtitleEn: 'Destroy the enemy fortress to win · Capture Treasure Zones A · B · C to grow stronger',
    timeBadgeVi: 'Chiếm Điểm A · B · C',
    timeBadgeEn: 'Capture Zones A · B · C',
    backdropImage: '/assets/maps/map_skypiea_shandora.jpg',
    accentHex: '#c084fc',
    pillClass: 'border-violet-400/45 bg-violet-500/15 text-violet-200',
    tabActiveClass:
      'border-violet-300/80 bg-gradient-to-r from-violet-500/25 to-fuchsia-500/20 text-violet-100 shadow-[0_0_20px_rgba(192,132,252,0.24)]',
    totalSlots: 4,
    team1Slots: [
      { slot: 1, team: 1, roleVi: 'Tấn Công · Điểm A/B', roleEn: 'Striker · Zone A/B' },
      { slot: 2, team: 1, roleVi: 'Yểm Trợ · Điểm B/C', roleEn: 'Support · Zone B/C' },
    ],
    team2Slots: [
      { slot: 3, team: 2, roleVi: 'Tấn Công · Điểm A/B', roleEn: 'Striker · Zone A/B' },
      { slot: 4, team: 2, roleVi: 'Yểm Trợ · Điểm B/C', roleEn: 'Support · Zone B/C' },
    ],
    rules: [
      {
        labelVi: 'Chiến đấu đồng đội 2vs2 thời gian thực, tranh đoạt 3 vùng Kho Báu A · B · C.',
        labelEn: 'Real-time 2v2 skirmish contesting 3 Treasure Zones (A · B · C).',
        highlight: true,
      },
      {
        labelVi: 'Giữ trọn cả 3 điểm sẽ kích hoạt đồng hồ Áp Đảo thắng nhanh!',
        labelEn: 'Holding all 3 zones simultaneously triggers the fast-win Domination countdown!',
      },
      {
        labelVi: 'Có thể cứu đồng đội bị gục & kích hoạt Pháo Chiến Hạm chung của cả đội.',
        labelEn: 'Revive downed allies and fire your squad’s voted Flagship Cannon.',
      },
      {
        labelVi: 'Đấu Thường không ảnh hưởng hạng Rank — thoải mái tập combo cùng bạn.',
        labelEn: 'Casual unranked match — zero Rank risk, ideal for duo synergy practice.',
      },
    ],
    Icon: Compass,
  },
  RANKED_3V3: {
    id: 'RANKED_3V3',
    tabLabelVi: '5vs5 MOBA',
    tabLabelEn: '5v5 MOBA',
    titleVi: '5vs5 MOBA Grand Line Rift',
    titleEn: '5v5 MOBA Grand Line Rift',
    shortTagVi: '5VS5 · MOBA RIFT',
    shortTagEn: '5V5 · MOBA RIFT',
    subtitleVi: '3 Đường · Mỗi Đường 3 Trụ, Mỗi Đội 10 Trụ · Lv.1–16 · Boss Hải Vương & Kraken Surume · 6 Bản Đồ',
    subtitleEn: '3 Lanes · 3 Towers Each, 10 per Team · Lv.1–16 · Sea King & Kraken Bosses · 6 Iconic Maps',
    timeBadgeVi: '3 Đường · 20 Trụ · Lv.16',
    timeBadgeEn: '3 Lanes · 20 Towers · Lv.16',
    backdropImage: '/assets/maps/map_grandline_rift.jpg',
    accentHex: '#34d399',
    pillClass: 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200',
    tabActiveClass:
      'border-emerald-300/80 bg-gradient-to-r from-emerald-500/25 to-cyan-500/20 text-emerald-100 shadow-[0_0_20px_rgba(52,211,153,0.24)]',
    totalSlots: 10,
    team1Slots: [
      { slot: 1, team: 1, roleVi: 'Đường Trên', roleEn: 'Top Lane' },
      { slot: 2, team: 1, roleVi: 'Đường Giữa', roleEn: 'Mid Lane' },
      { slot: 3, team: 1, roleVi: 'Đường Dưới', roleEn: 'Bot Lane' },
      { slot: 4, team: 1, roleVi: 'Đi Rừng', roleEn: 'Jungle' },
      { slot: 5, team: 1, roleVi: 'Hỗ Trợ', roleEn: 'Support' },
    ],
    team2Slots: [
      { slot: 6, team: 2, roleVi: 'Đường Trên', roleEn: 'Top Lane' },
      { slot: 7, team: 2, roleVi: 'Đường Giữa', roleEn: 'Mid Lane' },
      { slot: 8, team: 2, roleVi: 'Đường Dưới', roleEn: 'Bot Lane' },
      { slot: 9, team: 2, roleVi: 'Đi Rừng', roleEn: 'Jungle' },
      { slot: 10, team: 2, roleVi: 'Hỗ Trợ', roleEn: 'Support' },
    ],
    rules: [
      {
        labelVi: 'Bản đồ MOBA 3 đường (Top · Mid · Bot) · mỗi đường 3 trụ, mỗi đội 10 trụ tính cả Nhà Chính.',
        labelEn: 'Full 3-lane MOBA Rift (Top · Mid · Bot) with 3 towers in every lane, 10 per team including the Nexus.',
        highlight: true,
      },
      {
        labelVi: 'Lên cấp Lv.1 → Lv.16, farm lính & quái rừng, mua trang bị chiến thuật & phép bổ trợ.',
        labelEn: 'Level up Lv.1 → Lv.16, farm minions & jungle camps, build tactical items & summoner spells.',
      },
      {
        labelVi: 'Tranh đoạt Boss Hải Vương (Sea King) & Kraken Surume (tiến hóa ở phút 10; từ phút 16 chỉ còn Kraken Hải Hoàng, hạ được thì cả lính cũng hóa Kraken!).',
        labelEn: 'Contest Sea King & Kraken Surume bosses (they evolve at 10 min; from 16 min only the Emperor Kraken is left, and beating it turns your minions into Krakens!).',
        highlight: true,
      },
      {
        labelVi: 'Hai đội trưởng (người vào phòng đầu tiên) kéo búa bao, người thắng chọn 1 trong 6 bản đồ cho cả trận.',
        labelEn: 'The two captains (first into each room) play rock-paper-scissors; the winner picks 1 of 6 maps for everyone.',
        highlight: true,
      },
      {
        labelVi: 'Chơi trên cả 6 bản đồ Grand Line · Onigashima · Marineford · Dressrosa · Egghead · Elbaf — KHÔNG tính Rank.',
        labelEn: 'Play across all 6 themed maps — Grand Line, Onigashima, Marineford, Dressrosa, Egghead & Elbaf (unranked).',
      },
    ],
    Icon: MapPin,
  },
  COOP_BOSS_RAID: {
    id: 'COOP_BOSS_RAID',
    tabLabelVi: 'Co-op Boss',
    tabLabelEn: 'Co-op Boss',
    titleVi: 'Co-op 3N Săn Boss Tứ Hoàng',
    titleEn: 'Co-op 3P Emperor Boss Raid',
    shortTagVi: 'CO-OP · BOSS RAID',
    shortTagEn: 'CO-OP · BOSS RAID',
    subtitleVi: 'Tổ đội 3 thuyền trưởng cùng hạ Boss 3 giai đoạn · Hồi sinh đồng đội · Bảng DPS',
    subtitleEn: '3 captains team up against a 3-phase Emperor Boss · Revive allies · Live DPS board',
    timeBadgeVi: 'Boss 3 Giai Đoạn',
    timeBadgeEn: '3-Phase Boss',
    backdropImage: '/assets/maps/map_marineford.jpg',
    accentHex: '#fb7185',
    pillClass: 'border-rose-400/45 bg-rose-500/15 text-rose-200',
    tabActiveClass:
      'border-rose-300/80 bg-gradient-to-r from-rose-500/25 to-amber-500/20 text-rose-100',
    totalSlots: 3,
    team1Slots: [
      { slot: 1, team: 1, roleVi: 'Tiên Phong · Tank/DPS', roleEn: 'Vanguard · Tank/DPS' },
      { slot: 2, team: 1, roleVi: 'Sát Thương Chủ Lực', roleEn: 'Main Carry DPS' },
      { slot: 3, team: 1, roleVi: 'Hỗ Trợ · Hồi Sinh', roleEn: 'Support · Reviver' },
    ],
    team2Slots: [],
    rules: [
      {
        labelVi: '3 người cùng 1 phe hợp lực hạ Boss Tứ Hoàng trải qua 3 giai đoạn cuồng nộ.',
        labelEn: '3 allies team up to defeat an Emperor Boss across 3 escalating rage phases.',
        highlight: true,
      },
      {
        labelVi: 'Né vùng cảnh báo đỏ (telegraph) và đỡ/cứu đồng đội bị gục để giữ nhịp DPS.',
        labelEn: 'Dodge red telegraph zones and revive downed teammates to keep DPS high.',
      },
      {
        labelVi: 'Chế độ PvE Co-op — không trừ Sao hay Điểm Rank.',
        labelEn: 'PvE Co-op mode — zero Rank stars or RP at risk.',
      },
    ],
    Icon: Skull,
  },
};

const QUICK_CHAT_PRESETS_VI = [
  'Sẵn sàng chiến!',
  'Đợi bạn vào chút nhé',
  'Bắt đầu thôi!',
  'Kéo búa bao nhé!',
] as const;

const QUICK_CHAT_PRESETS_EN = [
  'Ready to fight!',
  'Wait a sec for a friend',
  'Let’s go!',
  'Win us the map!',
] as const;

function isFighterId(raw: unknown): raw is FighterId {
  return (
    typeof raw === 'string' &&
    Object.prototype.hasOwnProperty.call(FIGHTER_CATALOG, raw)
  );
}

function formatChatTime(ms: number): string {
  try {
    const d = new Date(ms);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  } catch {
    return '';
  }
}

function getPresenceOrder(status: FriendPresenceStatus): number {
  switch (status) {
    case 'ONLINE_LOBBY':
      return 0;
    case 'ONLINE_ROOM':
      return 1;
    case 'ONLINE_QUEUE':
      return 2;
    case 'ONLINE_MATCH':
      return 3;
    case 'OFFLINE':
    default:
      return 4;
  }
}

function getPresenceMeta(status: FriendPresenceStatus, isEn: boolean): {
  label: string;
  dotClass: string;
  textClass: string;
  canQuickInvite: boolean;
} {
  switch (status) {
    case 'ONLINE_LOBBY':
      return {
        label: isEn ? 'Online · Lobby' : 'Online · Sảnh',
        dotClass: 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]',
        textClass: 'text-emerald-300',
        canQuickInvite: true,
      };
    case 'ONLINE_ROOM':
      return {
        label: isEn ? 'In Room' : 'Đang ở phòng',
        dotClass: 'bg-sky-400',
        textClass: 'text-sky-300',
        canQuickInvite: true,
      };
    case 'ONLINE_QUEUE':
      return {
        label: isEn ? 'Queuing' : 'Đang ghép trận',
        dotClass: 'bg-amber-400',
        textClass: 'text-amber-300',
        canQuickInvite: true,
      };
    case 'ONLINE_MATCH':
      return {
        label: isEn ? 'In Match' : 'Đang trong trận',
        dotClass: 'bg-rose-400',
        textClass: 'text-rose-300',
        canQuickInvite: false,
      };
    case 'OFFLINE':
    default:
      return {
        label: isEn ? 'Offline' : 'Ngoại tuyến',
        dotClass: 'bg-slate-500',
        textClass: 'text-slate-400',
        canQuickInvite: false,
      };
  }
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    if (typeof document !== 'undefined') {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      ta.style.pointerEvents = 'none';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    }
  } catch {
    return false;
  }
  return false;
}

function assignParticipantsToSlots(
  participants: readonly PrivateRoomParticipant[],
  team1Defs: readonly SlotDefinition[],
  team2Defs: readonly SlotDefinition[]
): Map<MatchSlot, PrivateRoomParticipant> {
  const map = new Map<MatchSlot, PrivateRoomParticipant>();
  const allDefs = [...team1Defs, ...team2Defs];
  const validSlots = new Set<MatchSlot>(allDefs.map((d) => d.slot));
  const placedUids = new Set<string>();

  // Pass 1: exact slot match
  for (const p of participants) {
    if (validSlots.has(p.slot) && !map.has(p.slot)) {
      map.set(p.slot, p);
      placedUids.add(p.uid);
    }
  }

  // Pass 2: match remaining participants to open slot on their preferred team, then any open slot
  for (const p of participants) {
    if (placedUids.has(p.uid)) continue;
    const preferred = p.team === 2 ? team2Defs : team1Defs;
    const secondary = p.team === 2 ? team1Defs : team2Defs;
    const target =
      preferred.find((d) => !map.has(d.slot)) ??
      secondary.find((d) => !map.has(d.slot));
    if (target) {
      map.set(target.slot, p);
      placedUids.add(p.uid);
    }
  }

  return map;
}

export const CasualRoomPage: React.FC<CasualRoomPageProps> = ({
  lang,
  room,
  rtState,
  profile,
  selectedFighterId,
  selectedSquadIds,
  onLeaveRoom,
  onSwitchMode,
  onJoinRoomByCode,
  onOpenFriendsInvite,
  onOpenHeroSelect,
  onSelectFighter,
  onOpenShipDock,
  onStartMatch,
  onCancelMatchmaking,
  onlineFriends,
  onInviteFriend,
  onNotify,
}) => {
  const isEn = lang === 'en';
  const activeMode = normalizeOnlineQueueMode(room.mode);
  const modeMeta = MODE_META[activeMode] ?? MODE_META.RANKED_1V1;
  const ModeIcon = modeMeta.Icon;

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [localFallbackChat, setLocalFallbackChat] = useState<RoomShipChatMessage[]>([]);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [fetchedFriends, setFetchedFriends] = useState<SocialCaptainEntry[]>([]);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [invitedMap, setInvitedMap] = useState<Record<string, 'SENT' | 'COPIED'>>({});
  const [inlineToast, setInlineToast] = useState<{
    text: string;
    tone: 'emerald' | 'amber' | 'rose';
  } | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const copyCodeTimerRef = useRef<number | null>(null);
  const copyLinkTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const pushToast = useCallback(
    (text: string, tone: 'emerald' | 'amber' | 'rose' = 'emerald') => {
      setInlineToast({ text, tone });
      onNotify?.(text, tone);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setInlineToast(null);
      }, 3200);
    },
    [onNotify]
  );

  useEffect(() => {
    return () => {
      if (copyCodeTimerRef.current !== null) window.clearTimeout(copyCodeTimerRef.current);
      if (copyLinkTimerRef.current !== null) window.clearTimeout(copyLinkTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Reset local fallback chat & invite marks if roomCode changes
  useEffect(() => {
    setLocalFallbackChat([]);
    setInvitedMap({});
  }, [room.roomCode]);

  const loadFriendsList = useCallback(async () => {
    if (onlineFriends !== undefined || !profile) return;
    setLoadingFriends(true);
    try {
      const list = await liveOpsClient.fetchSocialCaptains();
      setFetchedFriends(Array.isArray(list) ? list : []);
    } catch {
      // Guest / offline gracefully renders empty state + Hub trigger
    } finally {
      setLoadingFriends(false);
    }
  }, [onlineFriends, profile]);

  useEffect(() => {
    void loadFriendsList();
  }, [loadFriendsList]);

  const localUid = profile?.uid ?? 'local_captain';
  const hostUid = room.host.uid;
  const isHost = !profile || localUid === hostUid;

  const activeFighterId: FighterId = useMemo(() => {
    if (selectedFighterId && isFighterId(selectedFighterId)) return selectedFighterId;
    if (profile?.showcaseFighterId && isFighterId(profile.showcaseFighterId)) {
      return profile.showcaseFighterId;
    }
    if (isFighterId(room.host.showcaseFighterId)) return room.host.showcaseFighterId;
    return 'luffy';
  }, [selectedFighterId, profile?.showcaseFighterId, room.host.showcaseFighterId]);

  const activeSquadIds: [FighterId, FighterId, FighterId] = useMemo(() => {
    const raw = selectedSquadIds ?? profile?.equippedSquadIds;
    if (raw && raw.length === 3 && raw.every(isFighterId)) {
      return [raw[0], raw[1], raw[2]];
    }
    const fallbacks: FighterId[] = ['luffy', 'zoro', 'sanji', 'shanks_crimson'];
    const picked: FighterId[] = [activeFighterId];
    for (const id of fallbacks) {
      if (picked.length >= 3) break;
      if (!picked.includes(id)) picked.push(id);
    }
    return [picked[0], picked[1] ?? 'zoro', picked[2] ?? 'sanji'];
  }, [selectedSquadIds, profile?.equippedSquadIds, activeFighterId]);

  const resolvedParticipants: PrivateRoomParticipant[] = useMemo(() => {
    const base =
      room.participants && room.participants.length > 0
        ? room.participants
        : rtState?.privateRoomParticipants && rtState.privateRoomParticipants.length > 0
          ? rtState.privateRoomParticipants
          : [
              {
                uid: room.host.uid,
                showcaseFighterId: room.host.showcaseFighterId,
                customAvatarUrl: room.host.customAvatarUrl,
                username: room.host.username,
                fighterId: isFighterId(room.host.showcaseFighterId)
                  ? room.host.showcaseFighterId
                  : activeFighterId,
                skinId: room.host.showcaseSkinId || 'skin_default',
                bountyElo: room.host.bountyElo,
                rankTier: room.host.rankTier,
                team: 1 as const,
                slot: 1 as MatchSlot,
                isBot: Boolean(room.host.isBot),
                equippedShipId: room.host.equippedShipId ?? DEFAULT_STARTER_SHIP_ID,
                equippedShipLevel: room.host.equippedShipLevel ?? 1,
                ownedShips:
                  profile && profile.uid === room.host.uid
                    ? profile.ownedShips
                    : undefined,
                shipLevels:
                  profile && profile.uid === room.host.uid
                    ? profile.shipLevels
                    : undefined,
              },
            ];

    return base.map((pt) =>
      pt.uid === localUid
        ? {
            ...pt,
            showcaseFighterId: profile?.showcaseFighterId ?? pt.showcaseFighterId,
            customAvatarUrl: profile ? profile.customAvatarUrl : pt.customAvatarUrl,
            fighterId: activeFighterId,
            equippedShipId:
              pt.equippedShipId ?? profile?.equippedShipId ?? DEFAULT_STARTER_SHIP_ID,
            equippedShipLevel:
              pt.equippedShipLevel ??
              profile?.shipLevels?.[profile?.equippedShipId ?? DEFAULT_STARTER_SHIP_ID] ??
              1,
            ownedShips: pt.ownedShips ?? profile?.ownedShips,
            shipLevels: pt.shipLevels ?? profile?.shipLevels,
          }
        : pt
    );
  }, [
    room.participants,
    room.host,
    rtState?.privateRoomParticipants,
    localUid,
    activeFighterId,
    profile,
  ]);

  const slotMap = useMemo(
    () =>
      assignParticipantsToSlots(
        resolvedParticipants,
        modeMeta.team1Slots,
        modeMeta.team2Slots
      ),
    [resolvedParticipants, modeMeta.team1Slots, modeMeta.team2Slots]
  );

  const participantUidSet = useMemo(
    () => new Set(resolvedParticipants.map((p) => p.uid)),
    [resolvedParticipants]
  );

  // Only the viewer's own side is shown; the other side is found when the match starts.
  const myTeam = resolvedParticipants.find((p) => p.uid === localUid)?.team ?? 1;
  const mySeats =
    myTeam === 2 && modeMeta.team2Slots.length > 0 ? modeMeta.team2Slots : modeMeta.team1Slots;
  const challengers = resolvedParticipants.filter((p) => p.team !== myTeam && !p.isBot);

  // Team flagship pool & votes from SHIPS_CATALOG
  const teamShipPool = useMemo(() => {
    const members =
      resolvedParticipants.length > 0
        ? resolvedParticipants
        : [
            {
              uid: localUid,
              username: profile?.username ?? (isEn ? 'Captain' : 'Thuyền Trưởng'),
              ownedShips: profile?.ownedShips ?? [DEFAULT_STARTER_SHIP_ID],
              shipLevels: profile?.shipLevels ?? { [DEFAULT_STARTER_SHIP_ID]: 1 },
              equippedShipId: profile?.equippedShipId ?? DEFAULT_STARTER_SHIP_ID,
              equippedShipLevel:
                profile?.shipLevels?.[profile?.equippedShipId ?? DEFAULT_STARTER_SHIP_ID] ?? 1,
            },
          ];
    return buildSortedTeamShipPool(members);
  }, [resolvedParticipants, localUid, profile, isEn]);

  const activeTeamShipId: ShipId = useMemo(() => {
    const candidate = room.selectedTeamShipId;
    if (candidate && isValidShipId(candidate)) return candidate;
    const profileShip = profile?.equippedShipId;
    if (profileShip && isValidShipId(profileShip)) return profileShip;
    const strongest = teamShipPool[teamShipPool.length - 1]?.shipId;
    return strongest ?? DEFAULT_STARTER_SHIP_ID;
  }, [room.selectedTeamShipId, profile?.equippedShipId, teamShipPool]);

  // Merged live chat messages
  const serverChatMessages = useMemo(
    () => room.shipChatMessages ?? rtState?.privateRoom?.shipChatMessages ?? [],
    [room.shipChatMessages, rtState?.privateRoom?.shipChatMessages]
  );

  const chatMessages = useMemo(() => {
    if (localFallbackChat.length === 0) return serverChatMessages;
    const deduped = localFallbackChat.filter(
      (localMsg) =>
        !serverChatMessages.some(
          (srv) =>
            srv.id === localMsg.id ||
            (srv.senderUid === localMsg.senderUid &&
              srv.text === localMsg.text &&
              Math.abs(srv.createdAtMs - localMsg.createdAtMs) < 8_000)
        )
    );
    return [...serverChatMessages, ...deduped].slice(-40);
  }, [serverChatMessages, localFallbackChat]);

  useEffect(() => {
    // Only the chat list may move: scrollIntoView would drag the whole page down to the chat.
    const list = chatEndRef.current?.parentElement;
    list?.scrollTo({ top: list.scrollHeight, behavior: 'smooth' });
  }, [chatMessages.length]);

  // Sorted friends for quick-invite panel
  const displayFriends = useMemo(() => {
    const source = onlineFriends ?? fetchedFriends;
    return [...source]
      .filter((c) => c.uid !== localUid)
      .sort((a, b) => {
        const friendDiff = Number(b.isFriend) - Number(a.isFriend);
        if (friendDiff !== 0) return friendDiff;
        const presDiff = getPresenceOrder(a.presence) - getPresenceOrder(b.presence);
        if (presDiff !== 0) return presDiff;
        return b.bountyElo - a.bountyElo;
      })
      .slice(0, 8);
  }, [onlineFriends, fetchedFriends, localUid]);

  const onlineFriendsCount = useMemo(
    () => displayFriends.filter((f) => f.presence !== 'OFFLINE').length,
    [displayFriends]
  );

  const inviteUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : '';
    return `${origin}/play?room=${encodeURIComponent(room.roomCode.toUpperCase())}`;
  }, [room.roomCode]);

  const queueStatus = rtState?.queueStatus ?? null;
  const isQueuing = Boolean(queueStatus);
  const wsConnected = rtState ? rtState.wsConnected : true;
  const pingMs = rtState?.pingMs ?? 0;

  const backdropSrc = modeMeta.backdropImage;

  const markImgFailed = useCallback((key: string) => {
    setFailedImages((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }, []);

  const handleCopyCode = useCallback(async () => {
    const code = room.roomCode.trim().toUpperCase();
    const ok = await copyTextToClipboard(code);
    if (ok) {
      setCopiedCode(true);
      pushToast(
        isEn ? `Copied room code: ${code}` : `Đã sao chép mã phòng: ${code}`,
        'emerald'
      );
      if (copyCodeTimerRef.current !== null) window.clearTimeout(copyCodeTimerRef.current);
      copyCodeTimerRef.current = window.setTimeout(() => setCopiedCode(false), 2200);
    } else {
      pushToast(
        isEn ? `Room code: ${code}` : `Mã phòng của bạn: ${code}`,
        'amber'
      );
    }
  }, [room.roomCode, isEn, pushToast]);

  const handleCopyInviteLink = useCallback(async () => {
    const ok = await copyTextToClipboard(inviteUrl);
    if (ok) {
      setCopiedLink(true);
      pushToast(
        isEn ? 'Invite link copied! Share it with friends.' : 'Đã sao chép link mời phòng! Gửi ngay cho bạn bè.',
        'emerald'
      );
      if (copyLinkTimerRef.current !== null) window.clearTimeout(copyLinkTimerRef.current);
      copyLinkTimerRef.current = window.setTimeout(() => setCopiedLink(false), 2200);
    }
  }, [inviteUrl, isEn, pushToast]);

  const handleJoinCodeSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const cleaned = joinCodeInput
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '');
      if (cleaned.length < 3) {
        pushToast(
          isEn ? 'Enter a valid room code first.' : 'Vui lòng nhập mã phòng hợp lệ.',
          'amber'
        );
        return;
      }
      if (cleaned === room.roomCode.trim().toUpperCase()) {
        pushToast(
          isEn ? 'You are already in this room.' : 'Bạn đang ở chính phòng này rồi.',
          'amber'
        );
        return;
      }
      if (onJoinRoomByCode) {
        onJoinRoomByCode(cleaned);
      } else {
        liveOpsClient.joinPrivateRoom(cleaned, activeFighterId, activeSquadIds);
      }
      setJoinCodeInput('');
      pushToast(
        isEn ? `Joining room #${cleaned}...` : `Đang vào phòng #${cleaned}...`,
        'amber'
      );
    },
    [
      joinCodeInput,
      room.roomCode,
      onJoinRoomByCode,
      activeFighterId,
      activeSquadIds,
      isEn,
      pushToast,
    ]
  );

  const handleSendChat = useCallback(
    (textOverride?: string, suggestedShipId?: ShipId) => {
      const raw = (textOverride ?? chatInput)
        .replace(/[\r\n\t]+/g, ' ')
        .replace(/[<>]/g, '')
        .trim()
        .slice(0, 140);
      if (!raw) return;

      liveOpsClient.sendRoomShipChat(raw, suggestedShipId ?? null);

      // Keep local echo if parent is rendering a standalone room snapshot without liveOpsClient.privateRoom
      const liveRoom = liveOpsClient.getRealtimeState().privateRoom;
      if (!liveRoom || liveRoom.roomCode !== room.roomCode) {
        setLocalFallbackChat((prev) =>
          [
            ...prev,
            {
              id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              senderUid: localUid,
              senderName: profile?.username ?? (isEn ? 'Captain' : 'Thuyền Trưởng'),
              text: raw,
              suggestedShipId: suggestedShipId ?? null,
              createdAtMs: Date.now(),
            },
          ].slice(-30)
        );
      }
      if (!textOverride) {
        setChatInput('');
      }
    },
    [chatInput, room.roomCode, localUid, profile?.username, isEn]
  );

  const handleVoteShip = useCallback(
    (shipId: ShipId) => {
      liveOpsClient.voteRoomShip(shipId);
      const entry = SHIPS_CATALOG[shipId];
      if (entry) {
        pushToast(
          isEn
            ? `Voted flagship: ${getLocalizedShipName(shipId, entry.name, 'en')}`
            : `Đã bầu chọn chiến hạm: ${entry.name}`,
          'amber'
        );
      }
    },
    [isEn, pushToast]
  );

  const handleQuickInviteCaptain = useCallback(
    async (captain: SocialCaptainEntry) => {
      try {
        if (onInviteFriend) {
          await onInviteFriend(captain);
          setInvitedMap((prev) => ({ ...prev, [captain.uid]: 'SENT' }));
          pushToast(
            isEn ? `Invited ${captain.username} to room!` : `Đã gửi lời mời tới ${captain.username}!`,
            'emerald'
          );
          return;
        }
        const res = await liveOpsClient.sendRoomInvite(
          captain.uid,
          room.roomCode,
          activeMode
        );
        if (res.deliveredOnline) {
          setInvitedMap((prev) => ({ ...prev, [captain.uid]: 'SENT' }));
          pushToast(
            isEn
              ? `Live invite sent to ${captain.username}!`
              : `Đã gửi lời mời trực tiếp tới ${captain.username}!`,
            'emerald'
          );
        } else {
          await copyTextToClipboard(inviteUrl);
          setInvitedMap((prev) => ({ ...prev, [captain.uid]: 'COPIED' }));
          pushToast(
            isEn
              ? `${captain.username} is busy/offline — invite link copied!`
              : `${captain.username} đang bận/offline — đã chép link mời!`,
            'amber'
          );
        }
      } catch {
        await copyTextToClipboard(inviteUrl);
        setInvitedMap((prev) => ({ ...prev, [captain.uid]: 'COPIED' }));
        pushToast(
          isEn ? 'Copied room invite link!' : 'Đã sao chép link mời phòng!',
          'amber'
        );
      }
    },
    [onInviteFriend, room.roomCode, activeMode, inviteUrl, isEn, pushToast]
  );

  // Yield cleanly the moment OnlineDraftOverlay or Active Match launches
  if (rtState?.draftState || rtState?.activeMatchStart) {
    return null;
  }

  const quickPresets = isEn ? QUICK_CHAT_PRESETS_EN : QUICK_CHAT_PRESETS_VI;
  const fillSec = queueStatus?.estimatedBotBackfillSec;
  const fillPct =
    queueStatus && typeof fillSec === 'number'
      ? Math.min(100, (queueStatus.elapsedSec / Math.max(1, queueStatus.elapsedSec + fillSec)) * 100)
      : 0;

  return (
    <div
      data-testid="casual-room-page"
      className="fixed inset-0 z-[55] flex flex-col bg-[#060b14] text-slate-100 overflow-hidden select-none"
    >
      {/* Dynamic Atmospheric Background */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {!failedImages[`bg_${backdropSrc}`] && (
          <img
            src={backdropSrc}
            alt=""
            onError={() => markImgFailed(`bg_${backdropSrc}`)}
            className="w-full h-full object-cover opacity-20 scale-105 blur-[2px] transition-all duration-700"
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 75% 55% at 18% 14%, rgba(14,165,233,0.16), transparent 62%), radial-gradient(ellipse 70% 50% at 84% 16%, rgba(244,63,94,0.13), transparent 62%), radial-gradient(ellipse 65% 45% at 50% 92%, rgba(229,184,75,0.10), transparent 65%), linear-gradient(180deg, rgba(6,11,20,0.88) 0%, rgba(7,13,25,0.94) 55%, rgba(5,9,18,0.98) 100%)',
          }}
        />
        {/* Crisp naval grid hairlines */}
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.5) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
      </div>

      {/* ==================== TOP HEADER BAR ==================== */}
      <header className="relative z-30 shrink-0 border-b border-amber-400/20 bg-[#070d1b]/92 backdrop-blur-xl shadow-[0_10px_34px_rgba(0,0,0,0.55)]">
        <div className="w-full max-w-[1920px] mx-auto px-4 sm:px-6 xl:px-10">
          {/* Primary Header Row */}
          <div className="py-2.5 sm:py-3 lp:py-1.5 flex flex-wrap lp:flex-nowrap items-center justify-between gap-2.5 sm:gap-3 lp:overflow-x-auto no-scrollbar lp:[&>*]:shrink-0">
            {/* Left: Leave + Mode Pill + Emerald Unranked Badge */}
            <div className="flex flex-wrap lp:flex-nowrap items-center gap-2 sm:gap-2.5 min-w-0">
              <button
                type="button"
                data-testid="casual-room-leave-btn"
                onClick={onLeaveRoom}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 bg-slate-900/90 hover:bg-rose-950/75 border border-slate-700/85 hover:border-rose-400/60 text-xs font-extrabold text-slate-200 hover:text-rose-100 transition-all cursor-pointer active:scale-[0.98]"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Leave Room' : 'Rời Phòng'}</span>
              </button>

              <div
                className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 border ${modeMeta.pillClass}`}
              >
                <ModeIcon className="w-4 h-4 shrink-0" />
                <span className="font-display text-sm sm:text-base font-black tracking-wide uppercase truncate max-w-[240px] sm:max-w-none">
                  {isEn ? modeMeta.titleEn : modeMeta.titleVi}
                </span>
              </div>

              {/* Prominent Emerald Unranked Badge */}
              <span
                data-testid="casual-room-unranked-badge"
                className="inline-flex lp:hidden items-center gap-1.5 rounded-full px-3 py-1 bg-emerald-500/18 border border-emerald-400/65 text-emerald-200 text-[10.5px] sm:text-[11px] font-black uppercase tracking-wider shadow-[0_0_18px_rgba(16,185,129,0.28)]"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>
                  {isEn
                    ? '✓ CASUAL · UNRANKED (NO RANK RISK)'
                    : '✓ ĐẤU THƯỜNG · KHÔNG TÍNH RANK'}
                </span>
              </span>
            </div>

            {/* Right: Telemetry + Voice + Room Code Badge + Quick Join Input */}
            <div className="flex flex-wrap lp:flex-nowrap items-center gap-2 sm:gap-2.5">
              {/* WS / Ping status pill */}
              <div
                className={`hidden xl:inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 border text-[10.5px] font-bold font-mono-num ${
                  wsConnected
                    ? 'border-emerald-500/30 bg-emerald-950/35 text-emerald-300'
                    : 'border-rose-500/40 bg-rose-950/40 text-rose-300'
                }`}
                title={wsConnected ? 'Realtime WebSocket Connected' : 'Reconnecting...'}
              >
                {wsConnected ? (
                  <Wifi className="w-3.5 h-3.5" />
                ) : (
                  <WifiOff className="w-3.5 h-3.5" />
                )}
                <span>
                  {wsConnected ? (pingMs > 0 ? `${pingMs}ms` : 'LIVE') : isEn ? 'OFF' : 'MẤT'}
                </span>
              </div>

              {/* Compact Team Voice Chat toggle */}
              <div className="hidden sm:block">
                <TeamVoiceChatWidget
                  variant="compact"
                  roomCodeOverride={room.roomCode}
                  language={lang}
                  forceShow
                />
              </div>

              {/* Big Monospace Room Code Badge + 1-Click Copy */}
              <div className="inline-flex items-center rounded-xl border border-amber-300/60 bg-gradient-to-r from-[#161b2c] to-[#11182b] overflow-hidden shadow-[0_0_20px_rgba(229,184,75,0.18)]">
                <div className="px-3 py-1.5 flex items-center gap-2 border-r border-amber-400/25">
                  <span className="text-[9px] font-extrabold uppercase tracking-widest text-amber-300/80 hidden sm:inline">
                    {isEn ? 'CODE' : 'MÃ PHÒNG'}
                  </span>
                  <span
                    data-testid="casual-room-code-display"
                    className="font-mono-num text-sm sm:text-base font-black tracking-[0.2em] text-amber-200 select-text"
                  >
                    {room.roomCode.toUpperCase()}
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="casual-room-copy-code-btn"
                  onClick={() => void handleCopyCode()}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-black transition-colors cursor-pointer ${
                    copiedCode
                      ? 'bg-emerald-500 text-stone-950'
                      : 'bg-amber-400/18 hover:bg-amber-400/30 text-amber-100'
                  }`}
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span>{isEn ? 'Copied!' : 'Đã Chép!'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Copy Code' : 'Sao Chép Mã'}</span>
                    </>
                  )}
                </button>
              </div>

              {/* Quick Join Another Room by Code */}
              <form
                onSubmit={handleJoinCodeSubmit}
                className="inline-flex items-center rounded-xl border border-slate-700/90 bg-slate-950/90 overflow-hidden focus-within:border-amber-400/70 transition-colors"
              >
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) =>
                    setJoinCodeInput(
                      e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)
                    )
                  }
                  placeholder={isEn ? 'Join code...' : 'Nhập mã phòng...'}
                  aria-label={isEn ? 'Join another room by code' : 'Nhập mã phòng để tham gia'}
                  className="w-[106px] sm:w-[126px] bg-transparent px-2.5 py-1.5 text-xs font-mono-num font-bold tracking-wider text-white placeholder:text-slate-500 placeholder:font-sans placeholder:tracking-normal focus:outline-none select-text"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1.5 bg-slate-800 hover:bg-amber-400 text-slate-200 hover:text-stone-950 text-[11px] font-black border-l border-slate-700/80 transition-colors cursor-pointer"
                >
                  {isEn ? 'Join' : 'Vào'}
                </button>
              </form>
            </div>
          </div>

          {/* Mode Switcher Tabs Strip */}
          <div className="pb-2.5 lp:pb-1.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
            <span className="shrink-0 text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mr-1 hidden md:inline-flex items-center gap-1">
              {!isHost && <Lock className="w-3 h-3 text-slate-500" />}
              <span>{isEn ? 'Mode:' : 'Chế độ:'}</span>
            </span>
            {SWITCHABLE_CASUAL_MODES.map((mId) => {
              const spec = MODE_META[mId];
              const TabIcon = spec.Icon;
              const isSelected = activeMode === mId;
              const canSwitch = isHost && !isQueuing;
              return (
                <button
                  key={mId}
                  type="button"
                  data-testid={`casual-room-mode-tab-${mId}`}
                  aria-pressed={isSelected}
                  disabled={!canSwitch && !isSelected}
                  title={
                    !isHost
                      ? isEn
                        ? 'Only the Room Host can change mode'
                        : 'Chỉ Chủ Phòng mới có thể đổi chế độ'
                      : isQueuing
                        ? isEn
                          ? 'Cancel queue first to switch mode'
                          : 'Hủy ghép trận trước khi đổi chế độ'
                        : isEn
                          ? spec.titleEn
                          : spec.titleVi
                  }
                  onClick={() => {
                    if (canSwitch && !isSelected) {
                      onSwitchMode(mId);
                    }
                  }}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11.5px] font-black border transition-all ${
                    isSelected
                      ? spec.tabActiveClass
                      : canSwitch
                        ? 'border-slate-700/75 bg-slate-900/65 text-slate-300 hover:border-amber-400/50 hover:text-white cursor-pointer'
                        : 'border-slate-800/80 bg-slate-950/50 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <TabIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? spec.tabLabelEn : spec.tabLabelVi}</span>
                </button>
              );
            })}

            {!isHost && (
              <span className="shrink-0 ml-auto hidden lg:inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-400">
                <Crown className="w-3 h-3 text-amber-400" />
                <span>
                  {isEn
                    ? `Host ${room.host.username} controls mode`
                    : `Chủ phòng ${room.host.username} chọn chế độ`}
                </span>
              </span>
            )}
          </div>
        </div>
      </header>

      {/* ==================== SCROLLABLE WIDE BODY ==================== */}
      <div className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden">
        <div className="w-full max-w-[1920px] mx-auto px-4 sm:px-6 xl:px-10 py-4 sm:py-5 lp:py-2">
          {/* Live Toast / Error Notice Banner */}
          {(inlineToast || rtState?.lastErrorNotice) && (
            <div
              role="status"
              aria-live="polite"
              className={`mb-4 flex items-center justify-between gap-3 rounded-xl px-4 py-2.5 border text-xs font-bold backdrop-blur-md ${
                inlineToast
                  ? inlineToast.tone === 'emerald'
                    ? 'border-emerald-400/55 bg-emerald-950/75 text-emerald-100'
                    : inlineToast.tone === 'rose'
                      ? 'border-rose-400/55 bg-rose-950/75 text-rose-100'
                      : 'border-amber-400/55 bg-amber-950/75 text-amber-100'
                  : 'border-rose-400/55 bg-rose-950/75 text-rose-100'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {inlineToast?.text ?? rtState?.lastErrorNotice}
                </span>
              </div>
              {inlineToast && (
                <button
                  type="button"
                  onClick={() => setInlineToast(null)}
                  aria-label={isEn ? 'Dismiss notification' : 'Đóng thông báo'}
                  className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {/* 12-Col Responsive Wide Grid (Team 1 + Team 2 = 8 cols | Comms/Friends/Rules = 4 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* ==================== LEFT / CENTER (8 COLS): ARENA ROSTER + MAP PICKER + HEROES + ACTIONS ==================== */}
            <main className="lg:col-span-8 flex flex-col gap-4 min-w-0">
              <WaitingRoomStage
                lang={lang}
                title={isEn ? modeMeta.titleEn : modeMeta.titleVi}
                subtitle={fillKeys(isEn ? modeMeta.subtitleEn : modeMeta.subtitleVi, isEn)}
                timeBadge={isEn ? modeMeta.timeBadgeEn : modeMeta.timeBadgeVi}
                backdropSrc={backdropSrc}
                accentHex={modeMeta.accentHex}
                seats={mySeats}
                occupants={slotMap}
                hostUid={hostUid}
                localUid={localUid}
                squadIds={activeMode === 'RANKED_1V1' ? activeSquadIds : undefined}
                challengers={challengers}
                onInvite={onOpenFriendsInvite}
                onChangeHero={onOpenHeroSelect}
              />

              {activeMode === 'RANKED_3V3' && (
                <section
                  data-testid="casual-room-map-duel-info"
                  className="wr-low rounded-2xl border border-amber-400/35 bg-[#0b1426]/92 px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2"
                >
                  <span className="text-2xl leading-none" aria-hidden="true">✌️✊✋</span>
                  <p className="flex-1 min-w-[220px] text-sm font-semibold text-slate-100">
                    {isEn
                      ? `Captains play rock-paper-scissors for the map. Your captain: ${room.host.username}.`
                      : `Hai đội trưởng kéo búa bao để giành quyền chọn map. Đội trưởng của bạn: ${room.host.username}.`}
                  </p>
                  <div className="flex -space-x-2">
                    {MOBA_MAP_THEMES.map((map) => (
                      <img
                        key={map.id}
                        src={map.previewImage}
                        alt={isEn ? map.nameEn : map.nameVi}
                        title={isEn ? map.nameEn : map.nameVi}
                        loading="lazy"
                        className="w-12 h-8 rounded-md object-cover border border-white/30"
                      />
                    ))}
                  </div>
                </section>
              )}

              <section
                data-testid="casual-room-action-bar"
                className="wr-bar rounded-2xl border border-amber-400/35 bg-[#0b1426]/95 p-3.5 sm:p-4 shadow-[0_18px_48px_rgba(0,0,0,0.6)]"
              >
                {isQueuing && queueStatus ? (
                  <div className="wr-search px-4 py-3.5 flex flex-wrap items-center justify-between gap-3" role="status">
                    <div className="flex items-center gap-3 text-cyan-50">
                      <Radio className="w-6 h-6 text-cyan-300 animate-pulse shrink-0" />
                      <div>
                        <div className="font-display text-base sm:text-lg font-black">
                          {isEn ? 'Looking for online players' : 'Đang tìm người chơi online'}
                        </div>
                        <div className="text-xs font-semibold text-cyan-200">
                          {typeof fillSec === 'number'
                            ? isEn
                              ? `Bots fill the free seats in ${fillSec}s`
                              : `Bot tự vào chỗ trống sau ${fillSec} giây`
                            : `${queueStatus.elapsedSec}s`}
                        </div>
                      </div>
                    </div>
                    {onCancelMatchmaking && isHost && (
                      <button
                        type="button"
                        data-testid="casual-room-cancel-queue-btn"
                        onClick={onCancelMatchmaking}
                        className="rounded-xl px-4 py-2.5 bg-rose-500/25 hover:bg-rose-500/45 border border-rose-400/60 text-sm font-black text-rose-50 cursor-pointer"
                      >
                        {isEn ? 'Cancel' : 'Hủy tìm'}
                      </button>
                    )}
                    <span className="wr-search__bar" style={{ width: `${fillPct}%` }} />
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row items-stretch gap-3">
                    <button
                      type="button"
                      data-testid="casual-room-invite-friends-btn"
                      onClick={onOpenFriendsInvite}
                      className="inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3 bg-sky-500/15 hover:bg-sky-500/30 border border-sky-400/50 text-sm font-black text-sky-50 cursor-pointer"
                    >
                      <Users className="w-5 h-5 text-sky-300" />
                      <span>{isEn ? 'Invite friends' : 'Mời bạn bè'}</span>
                    </button>
                    {isHost ? (
                      <button
                        type="button"
                        data-testid="casual-room-start-match-btn"
                        onClick={onStartMatch}
                        className="wr-go flex-1 font-display"
                      >
                        <Swords className="w-7 h-7 stroke-[2.5]" />
                        <span className="flex flex-col items-start leading-tight">
                          <span className="text-xl sm:text-2xl">{isEn ? 'Start' : 'Bắt đầu'}</span>
                          <span className="text-[11px] font-bold normal-case tracking-normal opacity-80">
                            {isEn ? 'Finds players online, bots fill the rest' : 'Tự ghép người online, thiếu thì bot vào'}
                          </span>
                        </span>
                      </button>
                    ) : (
                      <div className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-4 bg-emerald-500/18 border border-emerald-400/60 text-emerald-100 font-display text-base font-black">
                        <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
                        <span>{isEn ? 'Ready. Waiting for the captain' : 'Sẵn sàng. Chờ đội trưởng bắt đầu'}</span>
                      </div>
                    )}
                  </div>
                )}
              </section>
            </main>

            {/* ==================== RIGHT (4 COLS): LIVE CHAT + QUICK INVITE + RULES ==================== */}
            <aside className="lg:col-span-4 flex flex-col gap-4 min-w-0">
              {/* 1. LIVE ROOM CHAT */}
              <section
                data-testid="casual-room-chat-panel"
                className="rounded-2xl border border-slate-700/75 bg-[#091224]/92 backdrop-blur-md overflow-hidden shadow-[0_14px_40px_rgba(0,0,0,0.45)] flex flex-col"
              >
                <div className="px-4 py-2.5 border-b border-white/10 bg-slate-950/60 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-amber-300" />
                    <h3 className="font-display text-sm font-black uppercase tracking-wider text-white">
                      {isEn ? 'Room Chat' : 'Phòng Chat'}
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 bg-emerald-500/15 border border-emerald-400/35 text-[9.5px] font-extrabold text-emerald-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>LIVE</span>
                  </span>
                </div>

                {/* Message List */}
                <div className="h-[220px] sm:h-[245px] overflow-y-auto px-3.5 py-3 flex flex-col gap-2 bg-[#060c18]/55 select-text">
                  {chatMessages.length === 0 ? (
                    <div className="m-auto text-center px-3 py-4">
                      <MessageSquare className="w-6 h-6 text-slate-600 mx-auto mb-1.5" />
                      <p className="text-xs font-semibold text-slate-400">
                        {isEn
                          ? 'No messages yet. Coordinate heroes, map or team ship here!'
                          : 'Chưa có tin nhắn. Nhắn nhanh với đồng đội để chọn tướng, bản đồ hoặc chiến hạm!'}
                      </p>
                    </div>
                  ) : (
                    chatMessages.map((msg) => {
                      const isMine = msg.senderUid === localUid;
                      const suggestedShip =
                        msg.suggestedShipId && isValidShipId(msg.suggestedShipId)
                          ? SHIPS_CATALOG[msg.suggestedShipId]
                          : null;
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                        >
                          <div className="flex items-center gap-1.5 text-[9.5px] font-bold text-slate-400 px-1 mb-0.5">
                            <span className={isMine ? 'text-amber-300' : 'text-sky-300'}>
                              <PlayerTag name={msg.senderName} />
                            </span>
                            <span className="font-mono-num text-slate-500">
                              {formatChatTime(msg.createdAtMs)}
                            </span>
                          </div>
                          <div
                            className={`max-w-[88%] rounded-xl px-3 py-1.5 text-xs leading-snug break-words border ${
                              isMine
                                ? 'bg-amber-500/18 border-amber-400/40 text-amber-50 rounded-tr-sm'
                                : 'bg-slate-800/85 border-slate-700/80 text-slate-100 rounded-tl-sm'
                            }`}
                          >
                            <div>{isEn && msg.textEn ? msg.textEn : msg.text}</div>
                            {suggestedShip && (
                              <button
                                type="button"
                                onClick={() => handleVoteShip(suggestedShip.id)}
                                className="mt-1 inline-flex items-center gap-1 rounded bg-amber-400/20 hover:bg-amber-400/35 border border-amber-300/50 px-1.5 py-0.5 text-[9.5px] font-black text-amber-200 cursor-pointer"
                              >
                                <Anchor className="w-2.5 h-2.5" />
                                <span>
                                  {getLocalizedShipName(
                                    suggestedShip.id,
                                    suggestedShip.name,
                                    lang
                                  )}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Quick Callout Chips */}
                <div className="px-3 py-1.5 border-t border-white/8 bg-slate-950/45 flex flex-wrap items-center gap-1.5">
                  {quickPresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleSendChat(preset)}
                      className="shrink-0 rounded-full px-2.5 py-0.5 bg-slate-800/90 hover:bg-amber-400/20 border border-slate-700 hover:border-amber-300/50 text-[10px] font-bold text-slate-300 hover:text-amber-100 transition-colors cursor-pointer"
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                {/* Composer */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendChat();
                  }}
                  className="p-2.5 border-t border-white/10 bg-slate-950/75 flex items-center gap-2"
                >
                  <input
                    type="text"
                    maxLength={140}
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={isEn ? 'Type a room message...' : 'Nhập tin nhắn phòng...'}
                    aria-label={isEn ? 'Room chat message' : 'Tin nhắn phòng chat'}
                    className="flex-1 min-w-0 rounded-lg bg-slate-900/95 border border-slate-700/85 focus:border-amber-400/70 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none select-text"
                  />
                  <button
                    type="submit"
                    disabled={!chatInput.trim()}
                    aria-label={isEn ? 'Send message' : 'Gửi tin nhắn'}
                    className="shrink-0 rounded-lg p-2 bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-600 text-stone-950 transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </section>

              {/* 2. ONLINE FRIENDS QUICK-INVITE + COPYABLE INVITE LINK */}
              <section className="rounded-2xl border border-slate-700/75 bg-[#091224]/92 backdrop-blur-md p-4 shadow-[0_14px_40px_rgba(0,0,0,0.45)] flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <UserPlus className="w-4 h-4 text-sky-300 shrink-0" />
                    <h3 className="font-display text-sm font-black uppercase tracking-wider text-white truncate">
                      {isEn ? 'Quick-Invite Friends' : 'Mời Nhanh Bạn Bè Online'}
                    </h3>
                    {onlineFriendsCount > 0 && (
                      <span className="rounded-full px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-400/45 text-[9.5px] font-black font-mono-num text-emerald-300">
                        {onlineFriendsCount}
                      </span>
                    )}
                  </div>
                  {onlineFriends === undefined && profile && (
                    <button
                      type="button"
                      onClick={() => void loadFriendsList()}
                      disabled={loadingFriends}
                      title={isEn ? 'Refresh online friends' : 'Làm mới danh sách'}
                      className="p-1.5 rounded-lg border border-slate-700 bg-slate-900/80 hover:border-sky-400/60 text-slate-300 hover:text-sky-200 transition-colors cursor-pointer"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${loadingFriends ? 'animate-spin' : ''}`}
                      />
                    </button>
                  )}
                </div>

                {/* Copyable Share Link Box */}
                <div className="flex items-center gap-1.5 rounded-xl border border-slate-700/85 bg-slate-950/85 p-1.5">
                  <Link2 className="w-3.5 h-3.5 text-amber-300 ml-1.5 shrink-0" />
                  <input
                    type="text"
                    readOnly
                    value={inviteUrl}
                    aria-label={isEn ? 'Room invite link' : 'Đường dẫn mời phòng'}
                    onFocus={(e) => e.currentTarget.select()}
                    className="flex-1 min-w-0 bg-transparent text-[11px] font-mono-num text-slate-300 focus:outline-none truncate select-text"
                  />
                  <button
                    type="button"
                    data-testid="casual-room-copy-link-btn"
                    onClick={() => void handleCopyInviteLink()}
                    className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[10.5px] font-black transition-colors cursor-pointer ${
                      copiedLink
                        ? 'bg-emerald-500 text-stone-950'
                        : 'bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/45 text-sky-100'
                    }`}
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3 h-3 stroke-[3]" />
                        <span>{isEn ? 'Copied' : 'Đã Chép'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>{isEn ? 'Copy Link' : 'Chép Link'}</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Online Friends Compact List */}
                {displayFriends.length > 0 ? (
                  <div className="max-h-[188px] overflow-y-auto flex flex-col gap-1.5 pr-0.5">
                    {displayFriends.map((cap) => {
                      const pMeta = getPresenceMeta(cap.presence, isEn);
                      const inThisRoom = participantUidSet.has(cap.uid);
                      const inviteStatus = invitedMap[cap.uid];
                      const capFighter: FighterId = isFighterId(cap.showcaseFighterId)
                        ? cap.showcaseFighterId
                        : 'luffy';
                      return (
                        <div
                          key={cap.uid}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-800/90 bg-slate-950/65 px-2.5 py-1.5 hover:border-slate-700 transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="relative w-8 h-8 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                              <FighterEmblem id={capFighter} className="w-full h-full" />
                              <span
                                className={`absolute bottom-0.5 right-0.5 w-2 h-2 rounded-full ring-1 ring-slate-950 ${pMeta.dotClass}`}
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-white truncate">
                                {cap.username}
                              </div>
                              <div className={`text-[9.5px] font-bold truncate ${pMeta.textClass}`}>
                                {pMeta.label}
                              </div>
                            </div>
                          </div>

                          {inThisRoom ? (
                            <span className="shrink-0 rounded-md px-2 py-1 bg-emerald-500/15 border border-emerald-400/35 text-[9.5px] font-black text-emerald-300">
                              {isEn ? 'In Room' : 'Trong Phòng'}
                            </span>
                          ) : inviteStatus ? (
                            <span className="shrink-0 inline-flex items-center gap-0.5 rounded-md px-2 py-1 bg-emerald-500/20 border border-emerald-400/45 text-[9.5px] font-black text-emerald-200">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                              <span>
                                {inviteStatus === 'SENT'
                                  ? isEn
                                    ? 'Invited'
                                    : 'Đã Mời'
                                  : isEn
                                    ? 'Link'
                                    : 'Chép Link'}
                              </span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void handleQuickInviteCaptain(cap)}
                              className={`shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-black border transition-colors cursor-pointer ${
                                pMeta.canQuickInvite
                                  ? 'bg-sky-500/20 hover:bg-sky-400 text-sky-100 hover:text-stone-950 border-sky-400/50'
                                  : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border-slate-700'
                              }`}
                            >
                              {pMeta.canQuickInvite
                                ? isEn
                                  ? 'Invite'
                                  : 'Mời'
                                : isEn
                                  ? 'Share'
                                  : 'Gửi Link'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-700/80 bg-slate-950/45 px-3 py-3 text-center text-[11px] text-slate-400">
                    {loadingFriends
                      ? isEn
                        ? 'Loading online captains...'
                        : 'Đang tải danh sách bạn bè online...'
                      : isEn
                        ? 'Share the link above or open the Friends Hub to invite teammates.'
                        : 'Gửi link trên hoặc mở Danh Sách Bạn Bè để mời đồng đội vào phòng.'}
                  </div>
                )}

                <button
                  type="button"
                  onClick={onOpenFriendsInvite}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 bg-gradient-to-r from-sky-500/20 to-cyan-500/18 hover:from-sky-400/32 hover:to-cyan-400/28 border border-sky-400/50 text-xs font-black text-sky-100 transition-all cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 text-sky-300" />
                  <span>
                    {isEn ? 'Open Full Friends Hub' : 'Mở Danh Sách & Mời Bạn Bè'}
                  </span>
                </button>
              </section>

              {/* 3. MODE RULE SUMMARY CARD */}
              <section className="rounded-2xl border border-slate-700/75 bg-[#091224]/92 backdrop-blur-md p-4 shadow-[0_14px_40px_rgba(0,0,0,0.45)] flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Info className="w-4 h-4 text-amber-300 shrink-0" />
                    <h3 className="font-display text-sm font-black uppercase tracking-wider text-white">
                      {isEn ? 'Mode Rules' : 'Luật Chế Độ'}
                    </h3>
                  </div>
                  <span
                    className="rounded px-2 py-0.5 text-[9px] font-black uppercase tracking-wider border bg-slate-950/80"
                    style={{
                      borderColor: `${modeMeta.accentHex}88`,
                      color: modeMeta.accentHex,
                    }}
                  >
                    {isEn ? modeMeta.shortTagEn : modeMeta.shortTagVi}
                  </span>
                </div>

                <ul className="flex flex-col gap-2">
                  {modeMeta.rules.map((rule, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-[11.5px] leading-relaxed"
                    >
                      <Zap
                        className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                          rule.highlight ? 'text-amber-300' : 'text-slate-500'
                        }`}
                      />
                      <span
                        className={
                          rule.highlight
                            ? 'text-slate-100 font-semibold'
                            : 'text-slate-300/90'
                        }
                      >
                        {fillKeys(isEn ? rule.labelEn : rule.labelVi, isEn)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-1 rounded-xl border border-emerald-400/40 bg-emerald-950/35 px-3 py-2 flex items-center gap-2 text-[11px] font-bold text-emerald-200">
                  <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>
                    {isEn
                      ? 'Unranked Guarantee: No Rank Stars or RP will be gained or lost in this room.'
                      : 'Cam kết Đấu Thường: Không cộng/trừ Sao & Điểm Rank trong phòng này.'}
                  </span>
                </div>
              </section>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CasualRoomPage;
