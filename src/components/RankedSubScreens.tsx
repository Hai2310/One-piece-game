import { PlayerTag } from './TeamChat';
import { BotChatter, createBotChat, shipPitch } from '../../shared/botChat';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Anchor,
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Clock,
  Coins,
  Compass,
  Copy,
  Crosshair,
  Crown,
  Flame,
  Gem,
  Gift,
  Heart,
  Link2,
  Lock,
  MessageSquare,
  Play,
  Radio,
  RefreshCw,
  Send,
  Shield,
  ShieldCheck,
  Skull,
  Sparkles,
  Star,
  Swords,
  ThumbsUp,
  Trophy,
  Unlock,
  UserPlus,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';
import * as RankedLadderModule from '../../shared/rankedLadder';
import {
  BRAVERY_RP_MAX,
  BRAVERY_SHIELD_COST,
  LOSS_SHARDS_BY_MODE,
  WIN_SHARDS_BY_MODE,
  DIVISIONS_PER_TIER,
  LEGEND_LOOK_STARS,
  LEGEND_START_RP,
  LEGEND_START_STARS,
  RANKED_TIERS,
  RP_PER_DIVISION,
  RP_PER_STAR,
  STARS_PER_DIVISION,
  TOP_RANK_FULL_NAME,
  TOP_RANK_MIN_STARS,
  TOP_RANK_SIZE,
  WORLD_KING_ABOVE_STARS,
  WORLD_KING_LOOK,
  WORLD_KING_NAME,
  getRankFromRp,
  getRankName,
  getTopRankName,
  readRankedRp,
  readTopPlace,
  type RankedQueueMode,
  type RankedTierDef,
  type RankedTierId,
  type ResolvedRankInfo,
} from '../../shared/rankedLadder';
import { FIGHTER_CATALOG, type ExcitementTier, type FighterId } from '../../shared/economyCatalog';
import {
  DEFAULT_STARTER_SHIP_ID,
  SHIPS_CATALOG,
  SHIPS_WEAKEST_TO_STRONGEST,
  buildSortedTeamShipPool,
  clampShipLevel,
  computeShipCombatBonuses,
  isValidShipId,
  type ShipActiveCannonSpec,
  type ShipCannonArchetype,
  type ShipCatalogEntry,
  type ShipId,
  type TeamShipCandidateItem,
} from '../../shared/shipsCatalog';
import {
  INITIAL_BOUNTY_ELO,
  calculateBountyRankTier,
  formatBountyCompact,
  getBountyTierMeta,
  type BountyRankTier,
} from '../../shared/combatConstants';
import {
  normalizeOnlineQueueMode,
  type OnlineQueueMode,
  type PlayerPublicSummary,
} from '../../shared/protocol';
import {
  liveOpsClient,
  type ClientUserProfile,
  type RealtimeStateSnapshot,
} from '../network/LiveOpsClient';
import { getShortFighterName } from '../i18n';
import { CharacterPortrait } from './FighterEmblem';
import { RankEmblem, RankName, RankStar, getLocalizedRankTier, metalText, rankBadgeSrc, styleOfLook } from './RankEmblem';
import { RankShowcase3D, TOP_RANK_SLIDE, WORLD_KING_SLIDE, slideOfRank } from './rank3d/RankShowcase3D';
import { resolveProfileShipState, resolveShipArtworkPath } from './ShipDockModal';
import { TeamVoiceChatWidget } from './TeamVoiceChatWidget';

export type RankedViewId = 'HUB' | 'RANK_ROAD' | 'RANK_REWARDS' | 'LEADERBOARD' | 'WAITING_ROOM';

export type CaptainPresenceKind = 'LOBBY' | 'CREATING_ROOM' | 'IN_MATCH' | 'OFFLINE';

export interface SocialCaptainItem {
  uid: string;
  username: string;
  bountyElo: number;
  rankTier: BountyRankTier;
  /** Null when the server sent no rank: nothing is shown then. */
  rankedRp: number | null;
  /** Place among the first 50 of the rank board. */
  topPlace?: number | null;
  wins: number;
  fighterId: FighterId;
  isOnline: boolean;
  presenceKind: CaptainPresenceKind;
  statusLabelVi: string;
  statusLabelEn: string;
  isFriend: boolean;
  isVip: boolean;
  roomCode?: string | null;
}

export interface RankedModeCardSpec {
  id: RankedQueueMode;
  shortLabelVi: string;
  shortLabelEn: string;
  cardHeadlineVi: string;
  cardHeadlineEn: string;
  durationBadgeVi: string;
  durationBadgeEn: string;
  shardRuleVi: string;
  shardRuleEn: string;
  tacticalSummaryVi: string;
  tacticalSummaryEn: string;
  winsPerStar: number;
  shardsPerWin: number;
  waitingSeatsCount: 2 | 3 | 5;
  accentHex: string;
  borderClass: string;
  activeBgClass: string;
  Icon: React.ComponentType<{ className?: string }>;
}

export interface ExtendedResolvedRankInfo extends ResolvedRankInfo {
  stars6: number;
  maxStars6: number;
  starShards: number;
  shardsPerStar: number;
  totalStars: number;
}

type DynamicLadderExports = typeof RankedLadderModule & {
  SHARDS_PER_STAR?: number;
  MODE_WINS_PER_STAR?: Partial<Record<RankedQueueMode, number>>;
  WIN_SHARDS_BY_MODE?: Partial<Record<RankedQueueMode, number>>;
  RANK_STAR_MILESTONES?: ReadonlyArray<{
    id: string;
    starsRequired: number;
    rpRequired: number;
    titleVi: string;
    rewardDiamonds: number;
    rewardGold: number;
    badgeVi: string;
    accentHex: string;
  }>;
};

const dynLadder = RankedLadderModule as DynamicLadderExports;

export function getShardsPerStar(): number {
  return typeof dynLadder.SHARDS_PER_STAR === 'number' && dynLadder.SHARDS_PER_STAR > 0
    ? dynLadder.SHARDS_PER_STAR
    : 6;
}

export function getModeWinsPerStar(mode: RankedQueueMode): number {
  const fromMod = dynLadder.MODE_WINS_PER_STAR?.[mode];
  if (typeof fromMod === 'number' && fromMod > 0) return fromMod;
  if (mode === 'RANKED_1V1') return 3;
  if (mode === 'TREASURE_RUSH_2V2') return 2;
  return 1;
}

export function getModeWinShards(mode: RankedQueueMode): number {
  const fromMod = dynLadder.WIN_SHARDS_BY_MODE?.[mode];
  if (typeof fromMod === 'number' && fromMod > 0) return fromMod;
  if (mode === 'RANKED_1V1') return 2;
  if (mode === 'TREASURE_RUSH_2V2') return 3;
  return 6;
}

export function resolveExtendedRankInfo(rp: number): ExtendedResolvedRankInfo {
  const safeRp = Math.max(0, Math.floor(Number.isFinite(rp) ? rp : 0));
  const raw = getRankFromRp(safeRp) as ResolvedRankInfo & {
    starShards?: number;
    shardsPerStar?: number;
    totalStars?: number;
  };

  const shardsPerStar =
    typeof raw.shardsPerStar === 'number' && raw.shardsPerStar > 0
      ? raw.shardsPerStar
      : getShardsPerStar();

  const starShards =
    typeof raw.starShards === 'number' && Number.isFinite(raw.starShards)
      ? Math.max(0, Math.min(shardsPerStar - 1, Math.floor(raw.starShards)))
      : Math.max(0, Math.min(shardsPerStar - 1, Math.floor((safeRp % 600) / 100)));

  const totalStars =
    typeof raw.totalStars === 'number' && Number.isFinite(raw.totalStars)
      ? Math.max(0, Math.floor(raw.totalStars))
      : Math.max(0, Math.floor(safeRp / 600));

  const maxStars6 = raw.maxStars >= 6 ? raw.maxStars : 6;
  const stars6 =
    raw.maxStars >= 6
      ? raw.stars
      : raw.isMax
        ? Math.max(raw.stars, Math.max(0, totalStars - 180))
        : totalStars % 6;

  return {
    ...raw,
    stars: stars6,
    maxStars: maxStars6,
    stars6,
    maxStars6,
    starShards,
    shardsPerStar,
    totalStars,
  };
}

export function getTierUnlockStars(tierIndex: number): number {
  return Math.max(0, tierIndex * 36);
}

/** Points that show the emblem of a tier at its richest: division I, or the last look of Legend. */
export function getTierEmblemPreviewRp(tier: RankedTierDef, tierIndex: number): number {
  if (tierIndex < RANKED_TIERS.length - 1) {
    const nextMin = RANKED_TIERS[tierIndex + 1].minRp;
    return Math.max(tier.minRp, nextMin - RP_PER_DIVISION);
  }
  return LEGEND_START_RP + LEGEND_LOOK_STARS[LEGEND_LOOK_STARS.length - 1] * RP_PER_STAR;
}

export const RANKED_MODE_SPECS: readonly RankedModeCardSpec[] = [
  {
    id: 'RANKED_1V1',
    shortLabelVi: '1vs1 Solo · 3 Tướng',
    shortLabelEn: '1vs1 Solo · 3 Heroes',
    cardHeadlineVi: '1vs1 Solo · 3 Tướng Luân Phiên (∞)',
    cardHeadlineEn: '1vs1 Solo · 3-Hero Relay (∞)',
    durationBadgeVi: '⏱️ Không Giới Hạn (∞) · Chọn 3 Tướng',
    durationBadgeEn: '⏱️ Unlimited (∞) · Pick 3 Heroes',
    shardRuleVi: 'Solo 1vs1 (3 Tướng): Thắng 3 trận = +1 ★ (+2 Ấn/trận)',
    shardRuleEn: '1v1 Solo (3 Heroes): 3 Wins = +1 ★ (+2 Shards/win)',
    tacticalSummaryVi:
      '1 người tự chọn 3 tướng khác nhau đấu không giới hạn thời gian · Đổi tướng [{tag}]/[{tag_alt}] · Đánh đến khi cả 3 tướng hết HP!',
    tacticalSummaryEn:
      '1 player picks 3 distinct heroes · Unlimited time · Swap [{tag}]/[{tag_alt}] · Fight until all 3 heroes reach 0 HP!',
    winsPerStar: 3,
    shardsPerWin: 2,
    waitingSeatsCount: 2,
    accentHex: '#fbbf24',
    borderClass: 'border-amber-400/75',
    activeBgClass: 'from-[#22190c] via-[#13192e] to-[#0b1020]',
    Icon: Swords,
  },
  {
    id: 'RANKED_1V1_TEAM_RELAY',
    shortLabelVi: '1vs1 Luân Phiên (3 Người)',
    shortLabelEn: '1v1 Team Relay (3 players)',
    cardHeadlineVi: '1vs1 Luân Phiên · Phòng 3 Người (∞)',
    cardHeadlineEn: '1v1 Tag Relay · 3-Player Team (∞)',
    durationBadgeVi: '⏱️ Không Giới Hạn (∞) · 3 Người Thay Phiên',
    durationBadgeEn: '⏱️ Unlimited (∞) · 3 Players in Turns',
    shardRuleVi: 'Phòng 3 Người Luân Phiên: Thắng 2 trận = +1 ★ (+3 Ấn/trận)',
    shardRuleEn: '3-Player Relay: 2 Wins = +1 ★ (+3 Shards/win)',
    tacticalSummaryVi:
      'Lập phòng 3 người (mời bạn hoặc ghép tự động), 3 người chọn 3 tướng khác nhau. Xin đổi người bằng [{tag}] — người đang đấu bấm [{tag}] đồng ý để thay người, đánh hết HP cả 3 tướng!',
    tacticalSummaryEn:
      '3-player team room (invite friends or auto-match), 3 distinct heroes. Request tag-in with [{tag}] — active teammate presses [{tag}] to accept swap until all 3 heroes fall!',
    winsPerStar: 2,
    shardsPerWin: 3,
    waitingSeatsCount: 3,
    accentHex: '#ec4899',
    borderClass: 'border-pink-400/75',
    activeBgClass: 'from-[#2a0e24] via-[#17122c] to-[#0a0f1f]',
    Icon: Users,
  },
  {
    id: 'TREASURE_RUSH_2V2',
    shortLabelVi: '2vs2 Chiến Trường 2 Nhà',
    shortLabelEn: '2vs2 Twin Strongholds',
    cardHeadlineVi: '2vs2 Chiến Trường 2 Nhà · Phá Trụ Chính',
    cardHeadlineEn: '2vs2 Twin Strongholds · Destroy Nexus',
    durationBadgeVi: '⏱️ Không Giới Hạn (∞) · Hồi Sinh',
    durationBadgeEn: '⏱️ Unlimited (∞) · Respawn',
    shardRuleVi: 'Đấu 2vs2: Thắng 2 trận = +1 ★ (+3 Ấn/trận)',
    shardRuleEn: '2vs2 Squad: 2 Wins = +1 ★ (+3 Shards/win)',
    tacticalSummaryVi:
      'Không giới hạn thời gian · Phá Trụ Chính là thắng, có hồi sinh & K/D/A · Chiếm 3 Đài A·B·C & Outplay nhận MVP +20 RP.',
    tacticalSummaryEn:
      'Unlimited-time Twin-Stronghold arena · Destroy Enemy Nexus to win with respawn & K/D/A · Capture 3 Nodes A·B·C for +20 MVP RP.',
    winsPerStar: 2,
    shardsPerWin: 3,
    waitingSeatsCount: 2,
    accentHex: '#22d3ee',
    borderClass: 'border-cyan-400/75',
    activeBgClass: 'from-[#09222b] via-[#101a30] to-[#091020]',
    Icon: Coins,
  },
  {
    id: 'RANKED_3V3',
    shortLabelVi: '5vs5 Grand Line Rift',
    shortLabelEn: '5vs5 Grand Line Rift',
    cardHeadlineVi: '5vs5 MOBA Grand Line Rift',
    cardHeadlineEn: '5vs5 MOBA Grand Line Rift',
    durationBadgeVi: '👥 5v5 · Thiếu người có [BOT] · Phá Trụ Chính',
    durationBadgeEn: '👥 5v5 · [BOT]s fill in · Destroy Nexus',
    shardRuleVi: 'Đấu 5vs5: Thắng 1 trận = +1 ★ (+6 Ấn/trận)',
    shardRuleEn: '5vs5 MOBA: 1 Win = +1 ★ (+6 Shards/win)',
    tacticalSummaryVi:
      'MOBA 3 đường Grand Line Rift cho 10 người chơi, thiếu người có [BOT] vào thay · 20 Trụ, Sương Mù Chiến Tranh, Cấm/Chọn 1-2-2-2-2-1, K/D/A & Hồi Sinh (+1 ★/trận)!',
    tacticalSummaryEn:
      '3-lane MOBA Grand Line Rift for 10 players, [BOT]s take empty seats · 20 Towers, Fog of War, 1-2-2-2-2-1 Ban/Pick, K/D/A & Respawn (+1 ★/win)!',
    winsPerStar: 1,
    shardsPerWin: 6,
    waitingSeatsCount: 5,
    accentHex: '#f59e0b',
    borderClass: 'border-orange-400/80',
    activeBgClass: 'from-[#26131c] via-[#14182f] to-[#091020]',
    Icon: Users,
  },
] as const;

interface TierPrestigeLore {
  tierId?: RankedTierId;
  seaRegionVi: string;
  seaRegionEn: string;
  difficultyLabelVi: string;
  difficultyLabelEn: string;
  starLossRuleVi: string;
  starLossRuleEn: string;
  protectionRuleVi: string;
  protectionRuleEn: string;
  prestigeNoteVi: string;
  prestigeNoteEn: string;
}

/** What a match is worth, from the numbers the server uses. */
const winsOf = (m: RankedQueueMode) => WIN_SHARDS_BY_MODE[m];
const lossOf = (m: RankedQueueMode) => LOSS_SHARDS_BY_MODE[m];
const WIN_VI = `Thắng thêm ${winsOf('RANKED_1V1')} Ấn ở 1v1, ${winsOf('TREASURE_RUSH_2V2')} Ấn ở 2v2, ${winsOf('RANKED_3V3')} Ấn ở 5v5.`;
const WIN_EN = `A win adds ${winsOf('RANKED_1V1')} shards in 1v1, ${winsOf('TREASURE_RUSH_2V2')} in 2v2, ${winsOf('RANKED_3V3')} in 5v5.`;
const LOSS_VI = `Thua mất ${lossOf('RANKED_1V1')}, ${lossOf('TREASURE_RUSH_2V2')} và ${lossOf('RANKED_3V3')} Ấn.`;
const LOSS_EN = `A loss takes ${lossOf('RANKED_1V1')}, ${lossOf('TREASURE_RUSH_2V2')} and ${lossOf('RANKED_3V3')}.`;
const SHIELD_VI = `Đủ ${BRAVERY_SHIELD_COST} điểm Bản Lĩnh thì trận thua chỉ tốn ${BRAVERY_SHIELD_COST} điểm, không mất Ấn.`;
const SHIELD_EN = `With ${BRAVERY_SHIELD_COST} Bravery points a loss takes ${BRAVERY_SHIELD_COST} of them and no shards.`;

const TIER_PRESTIGE_LORE: Record<RankedTierId, TierPrestigeLore> = {
  EAST_BLUE: {
    tierId: 'EAST_BLUE',
    seaRegionVi: 'Vùng Biển Khởi Đầu · 0★ – 35★',
    seaRegionEn: 'Starting Sea · 0★ – 35★',
    difficultyLabelVi: 'Độ khó: Khởi Hành Tân Binh',
    difficultyLabelEn: 'Difficulty: Rookie Voyage',
    starLossRuleVi: `${WIN_VI} Tân binh thua chỉ mất 1 Ấn.`,
    starLossRuleEn: `${WIN_EN} A rookie loses only 1 shard.`,
    protectionRuleVi: `Không bao giờ âm sao. ${SHIELD_VI}`,
    protectionRuleEn: `Stars never go below zero. ${SHIELD_EN}`,
    prestigeNoteVi: 'Bước chân đầu tiên ghi danh lên Sổ Đăng Bộ Hải Tặc thế giới.',
    prestigeNoteEn: 'Your first official entry in the World Pirate Bounty Registry.',
  },
  GRAND_LINE: {
    tierId: 'GRAND_LINE',
    seaRegionVi: 'Nửa Đầu Đại Hải Trình · 36★ – 71★',
    seaRegionEn: 'Paradise Grand Line · 36★ – 71★',
    difficultyLabelVi: 'Độ khó: Sóng Dữ Log Pose',
    difficultyLabelEn: 'Difficulty: Log Pose Storms',
    starLossRuleVi: `${WIN_VI} ${LOSS_VI}`,
    starLossRuleEn: `${WIN_EN} ${LOSS_EN}`,
    protectionRuleVi: `Không bao giờ rớt dưới 36★ (Bạc VI). ${SHIELD_VI}`,
    protectionRuleEn: `Never drops below 36★ (Silver VI). ${SHIELD_EN}`,
    prestigeNoteVi: 'Mở khóa Khung Hải Trình Bạc & danh xưng Chinh Phục Log Pose.',
    prestigeNoteEn: 'Unlocks Silver Voyage Wanted Frame & Log Pose Conqueror title.',
  },
  SUPERNOVA: {
    tierId: 'SUPERNOVA',
    seaRegionVi: 'Quần Đảo Sabaody · 72★ – 107★',
    seaRegionEn: 'Sabaody Archipelago · 72★ – 107★',
    difficultyLabelVi: 'Độ khó: Thế Hệ Tồi Tệ Nhất',
    difficultyLabelEn: 'Difficulty: Worst Generation',
    starLossRuleVi: `${WIN_VI} ${LOSS_VI}`,
    starLossRuleEn: `${WIN_EN} ${LOSS_EN}`,
    protectionRuleVi: `Không bao giờ rớt dưới 72★ (Vàng VI). ${SHIELD_VI}`,
    protectionRuleEn: `Never drops below 72★ (Gold VI). ${SHIELD_EN}`,
    prestigeNoteVi: 'Phần thưởng bước ngoặt: Khung Truy Nã Hoàng Kim rực sáng trên bảng đấu.',
    prestigeNoteEn: 'Milestone unlock: Sovereign Golden Wanted Frame displayed in pre-match.',
  },
  WARLORD: {
    tierId: 'WARLORD',
    seaRegionVi: 'Pháo Đài Hải Quân & Tân Thế Giới · 108★ – 143★',
    seaRegionEn: 'Marineford & New World Gate · 108★ – 143★',
    difficultyLabelVi: 'Độ khó: Thất Vũ Hải Hoàng Gia',
    difficultyLabelEn: 'Difficulty: Royal Warlord',
    starLossRuleVi: `${WIN_VI} ${LOSS_VI}`,
    starLossRuleEn: `${WIN_EN} ${LOSS_EN}`,
    protectionRuleVi: `Không bao giờ rớt dưới 108★ (Bạch Kim VI). ${SHIELD_VI}`,
    protectionRuleEn: `Never drops below 108★ (Platinum VI). ${SHIELD_EN}`,
    prestigeNoteVi: 'Khung Vương Quyền Bạch Kim với đôi cánh kim khí uy nghi.',
    prestigeNoteEn: 'Platinum Sovereign Frame adorned with dual metallic wings.',
  },
  YONKO: {
    tierId: 'YONKO',
    seaRegionVi: 'Lãnh Hải Tứ Hoàng · 144★ – 179★',
    seaRegionEn: 'Emperor Territory · 144★ – 179★',
    difficultyLabelVi: 'Độ khó: Bá Chủ Tân Thế Giới',
    difficultyLabelEn: 'Difficulty: New World Emperor',
    starLossRuleVi: `${WIN_VI} ${LOSS_VI}`,
    starLossRuleEn: `${WIN_EN} ${LOSS_EN}`,
    protectionRuleVi: `Không bao giờ rớt dưới 144★ (Kim Cương VI). ${SHIELD_VI}`,
    protectionRuleEn: `Never drops below 144★ (Diamond VI). ${SHIELD_EN}`,
    prestigeNoteVi: 'Khung Haki Bá Vương tia chớp tím-đỏ áp đảo tinh thần đối thủ.',
    prestigeNoteEn: 'Conqueror Haki Lightning Frame radiating Emperor intimidation.',
  },
  PIRATE_KING: {
    tierId: 'PIRATE_KING',
    seaRegionVi: 'Đảo Cuối Laugh Tale · 180★+ Vô Hạn',
    seaRegionEn: 'Laugh Tale Summit · 180★+ Unlimited',
    difficultyLabelVi: 'Độ khó: Độc Tôn Huyền Thoại',
    difficultyLabelEn: 'Difficulty: Supreme Legend',
    starLossRuleVi: `Không còn tiểu bậc: cứ 6 Ấn thêm một sao Huyền Thoại, gom bao nhiêu cũng được. ${LOSS_VI}`,
    starLossRuleEn: `No divisions any more: every 6 shards add a Legend star, without limit. ${LOSS_EN}`,
    protectionRuleVi: 'Không bao giờ rớt dưới 180★. Huy hiệu lớn dần ở 5, 15, 30, 50 và 75 sao Huyền Thoại.',
    protectionRuleEn: 'Never drops below 180★. The emblem grows at 5, 15, 30, 50 and 75 Legend stars.',
    prestigeNoteVi: 'Gom hơn 100 sao Huyền Thoại, bạn mang danh hiệu Vua Thế Giới.',
    prestigeNoteEn: 'With more than 100 Legend stars you are called World King.',
  },
};

/** The two emblems past the six tiers. */
const WORLD_KING_LORE: TierPrestigeLore = {
  seaRegionVi: `Trên mọi vùng biển · từ ${LEGEND_START_STARS + WORLD_KING_ABOVE_STARS + 1}★`,
  seaRegionEn: `Above every sea · from ${LEGEND_START_STARS + WORLD_KING_ABOVE_STARS + 1}★`,
  difficultyLabelVi: 'Danh hiệu cao nhất của thang hạng',
  difficultyLabelEn: 'The highest title of the ladder',
  starLossRuleVi: `Thua trận vẫn mất Ấn như ở Huyền Thoại. Còn ${WORLD_KING_ABOVE_STARS} sao Huyền Thoại trở xuống thì tên trở lại là Huyền Thoại.`,
  starLossRuleEn: `Defeats cost Shards as in Legend. At ${WORLD_KING_ABOVE_STARS} Legend stars or fewer the name goes back to Legend.`,
  protectionRuleVi: `Khiên ${BRAVERY_SHIELD_COST} RP vẫn chặn được một trận thua, và không ai rớt dưới ${LEGEND_START_STARS}★.`,
  protectionRuleEn: `The ${BRAVERY_SHIELD_COST} RP shield still blocks one defeat, and nobody drops below ${LEGEND_START_STARS}★.`,
  prestigeNoteVi: `Dành cho người gom hơn ${WORLD_KING_ABOVE_STARS} sao Huyền Thoại: tên riêng và huy hiệu quả địa cầu đội vương miện.`,
  prestigeNoteEn: `For players with more than ${WORLD_KING_ABOVE_STARS} Legend stars: a name of their own and the crowned globe.`,
};

const TOP_RANK_LORE: TierPrestigeLore = {
  seaRegionVi: `${TOP_RANK_SIZE} người đầu bảng xếp hạng`,
  seaRegionEn: `The first ${TOP_RANK_SIZE} of the rank board`,
  difficultyLabelVi: `Danh hiệu ${TOP_RANK_FULL_NAME.vi}`,
  difficultyLabelEn: `The title ${TOP_RANK_FULL_NAME.en}`,
  starLossRuleVi: `Danh hiệu đi theo bảng xếp hạng: ra khỏi ${TOP_RANK_SIZE} người đầu là trở về tên hạng thật.`,
  starLossRuleEn: `The title follows the board: leave the first ${TOP_RANK_SIZE} and your real rank name is back.`,
  protectionRuleVi: `Cần ít nhất ${TOP_RANK_MIN_STARS}★. Bằng điểm thì xét số trận thắng đấu hạng, rồi đến tiền truy nã.`,
  protectionRuleEn: `Needs at least ${TOP_RANK_MIN_STARS}★. Equal points are split by ranked wins, then by bounty.`,
  prestigeNoteVi: 'Tên mang số thứ hạng, huy hiệu đinh ba riêng, bậc thật vẫn hiện ngay bên dưới.',
  prestigeNoteEn: 'The name carries the place, the trident emblem is theirs alone, and the real rank stays below.',
};

export interface StarMilestoneChestSpec {
  starsRequired: number;
  titleVi: string;
  titleEn: string;
  subtitleVi: string;
  subtitleEn: string;
  diamonds: number;
  gold: number;
  bonusBadgeVi: string;
  bonusBadgeEn: string;
  accentHex: string;
}

export const STAR_MILESTONE_CHESTS: readonly StarMilestoneChestSpec[] = [
  {
    starsRequired: 6,
    titleVi: 'Rương Khởi Hành Bậc V',
    titleEn: 'Division V Departure Chest',
    subtitleVi: 'Vượt Tiểu Bậc đầu tiên',
    subtitleEn: 'Clear first sub-division',
    diamonds: 30,
    gold: 1200,
    bonusBadgeVi: 'Ấn Chiến Công Đầu Mùa',
    bonusBadgeEn: 'First Voyage Seal',
    accentHex: '#d97706',
  },
  {
    starsRequired: 18,
    titleVi: 'Rương Nửa Chặng Biển Đông',
    titleEn: 'Mid-East Blue Chest',
    subtitleVi: 'Chạm mốc Đồng III',
    subtitleEn: 'Reach Bronze III',
    diamonds: 65,
    gold: 2500,
    bonusBadgeVi: 'Tiếp Tế Hải Trình',
    bonusBadgeEn: 'Fleet Supply Cache',
    accentHex: '#f59e0b',
  },
  {
    starsRequired: 36,
    titleVi: 'Rương Đột Phá Grand Line',
    titleEn: 'Grand Line Breakthrough Chest',
    subtitleVi: 'Thăng Đại Bậc Bạc',
    subtitleEn: 'Promote to Silver Tier',
    diamonds: 120,
    gold: 4500,
    bonusBadgeVi: 'Khung Hải Trình Bạc',
    bonusBadgeEn: 'Silver Voyage Frame',
    accentHex: '#94a3b8',
  },
  {
    starsRequired: 72,
    titleVi: 'Rương Siêu Tân Tinh',
    titleEn: 'Supernova Sovereign Chest',
    subtitleVi: 'Thăng Đại Bậc Vàng',
    subtitleEn: 'Promote to Gold Tier',
    diamonds: 250,
    gold: 8000,
    bonusBadgeVi: 'Khung Truy Nã Hoàng Kim',
    bonusBadgeEn: 'Golden Wanted Frame',
    accentHex: '#eab308',
  },
  {
    starsRequired: 108,
    titleVi: 'Rương Thất Vũ Hải',
    titleEn: 'Royal Warlord Chest',
    subtitleVi: 'Thăng Đại Bậc Bạch Kim',
    subtitleEn: 'Promote to Platinum Tier',
    diamonds: 450,
    gold: 13500,
    bonusBadgeVi: 'Khung Vương Quyền Bạch Kim',
    bonusBadgeEn: 'Platinum Warlord Frame',
    accentHex: '#22d3ee',
  },
  {
    starsRequired: 144,
    titleVi: 'Rương Tứ Hoàng Bá Vương',
    titleEn: 'Yonko Conqueror Chest',
    subtitleVi: 'Thăng Đại Bậc Kim Cương',
    subtitleEn: 'Promote to Diamond Tier',
    diamonds: 750,
    gold: 22000,
    bonusBadgeVi: 'Khung Haki Bá Vương',
    bonusBadgeEn: 'Conqueror Haki Frame',
    accentHex: '#a855f7',
  },
  {
    starsRequired: 180,
    titleVi: 'Đại Kho Báu Laugh Tale',
    titleEn: 'Laugh Tale One Piece Vault',
    subtitleVi: 'Đăng quang Vua Hải Tặc',
    subtitleEn: 'Crowned Pirate King',
    diamonds: 1200,
    gold: 35000,
    bonusBadgeVi: 'Khung Huyền Thoại Laugh Tale',
    bonusBadgeEn: 'Mythic Laugh Tale Frame',
    accentHex: '#ef4444',
  },
] as const;

export function getResolvedStarMilestoneChests(): readonly StarMilestoneChestSpec[] {
  const fromLadder = dynLadder.RANK_STAR_MILESTONES;
  if (Array.isArray(fromLadder) && fromLadder.length > 0) {
    return fromLadder.map((ms, idx) => {
      const fallback = STAR_MILESTONE_CHESTS[idx] ?? STAR_MILESTONE_CHESTS[0];
      return {
        starsRequired: ms.starsRequired,
        titleVi: ms.titleVi,
        titleEn: fallback.titleEn,
        subtitleVi: ms.badgeVi,
        subtitleEn: fallback.subtitleEn,
        diamonds: ms.rewardDiamonds,
        gold: ms.rewardGold,
        bonusBadgeVi: ms.badgeVi,
        bonusBadgeEn: fallback.bonusBadgeEn,
        accentHex: ms.accentHex || fallback.accentHex,
      };
    });
  }
  return STAR_MILESTONE_CHESTS;
}

export const SculptedStarSvg: React.FC<{
  filled: boolean;
  sizePx?: number;
  highlight?: boolean;
  locked?: boolean;
  animated?: boolean;
  delaySec?: number;
}> = ({
  filled,
  sizePx = 28,
  highlight = false,
  locked = false,
  animated = false,
  delaySec = 0,
}) => (
  <svg
    width={sizePx}
    height={sizePx}
    viewBox="0 0 28 28"
    aria-hidden="true"
    className={`transition-transform duration-300 ${
      filled
        ? `${
            highlight
              ? 'drop-shadow-[0_0_12px_rgba(250,204,21,0.95)]'
              : 'drop-shadow-[0_0_7px_rgba(251,191,36,0.8)]'
          } ${animated ? 'rank-star-ignite' : highlight ? 'scale-105' : ''}`
        : locked
          ? 'opacity-35'
          : 'opacity-55'
    }`}
    style={filled && animated ? { animationDelay: `${delaySec}s` } : undefined}
  >
    <polygon
      points="14,2 17.6,9.5 25.8,10.7 19.9,16.5 21.3,24.7 14,20.8 6.7,24.7 8.1,16.5 2.2,10.7 10.4,9.5"
      fill={filled ? '#fbbf24' : locked ? '#090e1a' : '#0d1528'}
      stroke={filled ? '#fef9c3' : locked ? '#334155' : '#64748b'}
      strokeWidth="1.75"
      strokeLinejoin="round"
    />
    {filled && (
      <polygon
        points="14,5.2 16.3,9.9 21.5,10.7 17.8,14.3 18.7,19.5 14,17.1"
        fill="#fef9c3"
        fillOpacity="0.65"
      />
    )}
  </svg>
);

export const StarShardCrestSvg: React.FC<{
  active: boolean;
  sizePx?: number;
}> = ({ active, sizePx = 18 }) => (
  <svg
    width={sizePx}
    height={sizePx}
    viewBox="0 0 24 24"
    aria-hidden="true"
    className={active ? 'drop-shadow-[0_0_8px_rgba(251,191,36,0.85)]' : 'opacity-45'}
  >
    <polygon
      points="12,2 19,8.5 16,21 8,21 5,8.5"
      fill={active ? '#f59e0b' : '#0f172a'}
      stroke={active ? '#fef08a' : '#475569'}
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    {active && (
      <polygon points="12,4.5 16.2,9 12,17.5 7.8,9" fill="#fef9c3" fillOpacity="0.65" />
    )}
  </svg>
);

export const TreasureChestSvg: React.FC<{
  accentHex: string;
  unlocked: boolean;
  sizePx?: number;
}> = ({ accentHex, unlocked, sizePx = 56 }) => (
  <svg
    width={sizePx}
    height={sizePx}
    viewBox="0 0 64 64"
    aria-hidden="true"
    className={
      unlocked ? 'drop-shadow-[0_6px_16px_rgba(251,191,36,0.45)]' : 'opacity-65 grayscale-[35%]'
    }
  >
    {/* Domed Pirate Lid */}
    <path
      d="M10,28 C10,16 20,11 32,11 C44,11 54,16 54,28 Z"
      fill={unlocked ? '#78350f' : '#1e293b'}
      stroke={unlocked ? '#fbbf24' : '#64748b'}
      strokeWidth="2.4"
    />
    {/* Chest Base */}
    <rect
      x="10"
      y="28"
      width="44"
      height="24"
      rx="4"
      fill={unlocked ? '#451a03' : '#0f172a'}
      stroke={unlocked ? '#fbbf24' : '#64748b'}
      strokeWidth="2.4"
    />
    {/* Brass Straps */}
    <rect x="20" y="13" width="5" height="39" fill={unlocked ? '#f59e0b' : '#475569'} />
    <rect x="39" y="13" width="5" height="39" fill={unlocked ? '#f59e0b' : '#475569'} />
    {/* Center Gem Lock */}
    <polygon
      points="32,22 39,28 36,37 28,37 25,28"
      fill={unlocked ? accentHex : '#334155'}
      stroke={unlocked ? '#fef9c3' : '#94a3b8'}
      strokeWidth="1.8"
    />
  </svg>
);

export const ConquerorVsDividerSvg: React.FC<{ size?: 'md' | 'lg' }> = ({ size = 'md' }) => (
  <div
    className={`relative inline-flex items-center justify-center select-none shrink-0 ${
      size === 'lg' ? 'h-24 w-24' : 'h-16 w-16 sm:h-20 sm:w-20'
    }`}
  >
    <svg
      viewBox="0 0 120 120"
      aria-hidden="true"
      className="w-full h-full overflow-visible drop-shadow-[0_0_22px_rgba(245,158,11,0.65)]"
    >
      <path
        d="M60,4 L49,36 L68,43 L40,84 L58,77 L48,116"
        fill="none"
        stroke="#ef4444"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polygon
        points="60,16 100,38 92,84 60,104 28,84 20,38"
        fill="#080d1a"
        stroke="#fbbf24"
        strokeWidth="3.2"
      />
      <text
        x="60"
        y="71"
        textAnchor="middle"
        fill="#fde047"
        stroke="#020617"
        strokeWidth="4"
        paintOrder="stroke"
        fontSize="34"
        fontWeight="900"
        fontFamily="Oswald, Impact, sans-serif"
        letterSpacing="2"
      >
        VS
      </text>
    </svg>
  </div>
);

// ==================== VIEW 2: RANK ROAD ('RANK_ROAD') ====================

export interface RankRoadScreenProps {
  isEn: boolean;
  selectedLadderQueue: RankedQueueMode;
  rankedMap: Record<RankedQueueMode, number>;
  /** Place among the first 50 of the rank board, when it was won with the points of this queue. */
  topPlace?: number | null;
  onSelectLadderQueue: (mode: RankedQueueMode) => void;
  onBackToHub: () => void;
  onOpenRewards: () => void;
  onOpenLeaderboard: () => void;
}

/** One look on the road: its badge, its name and the stars it asks for. */
const RankLookCard: React.FC<{
  look: number;
  note: string;
  /** Stars won inside this step; left out in Legend, whose stars have no limit. */
  stars?: number;
  state: 'now' | 'done' | 'ahead';
  active: boolean;
  isEn: boolean;
  onClick: () => void;
}> = ({ look, note, stars, state, active, isEn, onClick }) => (
  <button
    type="button"
    data-testid={`rank-look-card-${look}`}
    aria-pressed={active}
    onClick={onClick}
    className={`relative flex min-w-0 cursor-pointer flex-col items-center rounded-xl border px-1 pb-2 pt-1.5 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
      active
        ? 'border-cyan-300 bg-cyan-950/40 ring-1 ring-cyan-300/70'
        : state === 'now'
          ? 'border-amber-400 bg-amber-950/35'
          : state === 'done'
            ? 'border-emerald-400/35 bg-emerald-950/15 hover:border-emerald-300/70'
            : 'border-slate-800 bg-[#070c19] hover:border-slate-500'
    }`}
  >
    {state === 'now' && (
      <span className="absolute -top-2 z-10 rounded-full bg-amber-400 px-2 text-[10px] font-black leading-4 text-stone-950">
        {isEn ? 'You' : 'Bạn'}
      </span>
    )}
    <img
      src={rankBadgeSrc(look)}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      className={`aspect-square w-full max-w-[116px] lg:max-w-[172px] ${state === 'ahead' ? 'opacity-85 saturate-[.7]' : ''}`}
    />
    <span className="font-display max-w-full whitespace-nowrap text-[12.5px] font-black uppercase leading-tight lg:text-base" style={metalText(styleOfLook(look))}>
      {getRankName({ look }, isEn ? 'en' : 'vi')}
    </span>
    <span className="font-mono text-[10px] font-bold text-slate-300 lg:text-[11px]">{note}</span>
    {stars !== undefined && (
      <span className="mt-0.5 flex gap-px" aria-hidden="true">
        {Array.from({ length: STARS_PER_DIVISION }, (_, i) => (
          <RankStar key={i} filled={i < stars} px={12} animated={false} />
        ))}
      </span>
    )}
  </button>
);

/** Stars at which the road reaches the next tier, and its end at the World King. */
const ROAD_END_STARS = LEGEND_START_STARS + WORLD_KING_ABOVE_STARS + 1;
const ROAD_TICKS = [...RANKED_TIERS.slice(1).map((_, i) => getTierUnlockStars(i + 1)), ROAD_END_STARS];
const ROAD_COLOURS =
  'linear-gradient(90deg, #d97706 0%, #94a3b8 13%, #eab308 26%, #22d3ee 38%, #c084fc 51%, #ef4444 64%, #ffe28a 100%)';

export const RankRoadScreen: React.FC<RankRoadScreenProps> = ({
  isEn,
  selectedLadderQueue,
  rankedMap,
  topPlace = null,
  onSelectLadderQueue,
  onBackToHub,
  onOpenRewards,
  onOpenLeaderboard,
}) => {
  const lang = isEn ? 'en' : 'vi';
  const currentRank = resolveExtendedRankInfo(rankedMap[selectedLadderQueue]);
  /** 0 to 5: the tiers, then the World King and the Sea God. */
  const [slide, setSlide] = useState(() => (topPlace !== null ? TOP_RANK_SLIDE : slideOfRank(currentRank)));
  const [previewStep, setPreviewStep] = useState<number | null>(null);

  const legendIndex = RANKED_TIERS.length - 1;
  const isTier = slide <= legendIndex;
  const isLegend = slide === legendIndex;
  const isTopSlide = slide === TOP_RANK_SLIDE;
  const tier = RANKED_TIERS[Math.min(slide, legendIndex)];
  const tierLoc = getLocalizedRankTier(tier.id, isEn);
  const lore = isTopSlide ? TOP_RANK_LORE : slide === WORLD_KING_SLIDE ? WORLD_KING_LORE : TIER_PRESTIGE_LORE[tier.id];
  const crest = styleOfLook(isTier ? slide * DIVISIONS_PER_TIER : WORLD_KING_LOOK + (isTopSlide ? 1 : 0));
  const accent = isTier ? tier.accentHex : crest.name[2];
  const light = isTier ? tier.secondaryHex : crest.name[1];
  const unlockStars = isTier ? getTierUnlockStars(slide) : ROAD_END_STARS;
  const missingStars = isTopSlide ? 0 : Math.max(0, unlockStars - currentRank.totalStars);
  const roadPct = Math.max(1.5, Math.min(100, (currentRank.totalStars / ROAD_END_STARS) * 100));

  return (
    <div
      data-testid="ranked-road-screen"
      className="pointer-events-auto flex-1 min-h-0 flex flex-col overflow-hidden bg-[#050812]/96"
    >
      {/* Compact Sticky Top Navigation & Queue Selector Header */}
      <header className="shrink-0 z-10 border-b border-amber-400/25 bg-gradient-to-r from-[#0a1226]/98 via-[#14102a]/98 to-[#0a1226]/98 px-4 sm:px-6 pt-3 pb-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.55)]">
        <div className="mx-auto w-full max-w-[1440px] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <button
              type="button"
              data-testid="ranked-road-back-btn"
              onClick={onBackToHub}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/50 bg-[#0c1428] hover:bg-amber-400 hover:text-stone-950 px-3.5 py-2 text-xs font-extrabold text-amber-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Back to Ranked Hub' : 'Quay lại Sảnh Đấu Hạng'}</span>
            </button>

            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-black text-white tracking-wide uppercase">
                {isEn ? 'Rank Road' : 'Hải Trình Danh Vọng'}
              </h1>
              <p className="text-[11px] font-semibold text-amber-200">
                {isEn
                  ? 'Every tier climbs from VI to I. Legend collects stars without limit.'
                  : 'Mỗi bậc đi từ VI lên I. Đến Huyền Thoại thì gom sao không giới hạn.'}
              </p>
            </div>
          </div>

          {/* Queue Switcher + Total Stars Pill */}
          <div className="flex flex-wrap items-center gap-2 max-w-full shrink-0">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-200 whitespace-nowrap">
              <SculptedStarSvg filled sizePx={16} />
              <span className="font-mono font-black">
                {isEn ? `Total ${currentRank.totalStars} ★` : `Tổng ${currentRank.totalStars} ★`}
              </span>
            </div>

            <div className="inline-flex items-center rounded-xl border border-slate-800 bg-[#091022] p-1 gap-1 max-w-full overflow-x-auto no-scrollbar *:shrink-0">
              {RANKED_MODE_SPECS.map((m) => {
                const active = selectedLadderQueue === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectLadderQueue(m.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-amber-400 text-stone-950 font-black'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {isEn ? m.shortLabelEn : m.shortLabelVi}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      {/* Scrollable Showcase Content */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 pt-4 pb-6">
        <div className="mx-auto w-full max-w-[1440px] flex flex-col gap-4">
          {/* The emblems in 3D, turned by hand; everything below describes the one in the middle */}
          <section
            aria-label={isEn ? 'Rank emblems' : 'Huy hiệu các hạng'}
            className="relative min-w-0 overflow-hidden rounded-2xl border pb-3 transition-colors duration-500"
            style={{
              borderColor: `${accent}66`,
              background: `radial-gradient(ellipse at 50% 34%, ${accent}2e 0%, #0a1122 48%, #060913 100%)`,
            }}
          >
            <RankShowcase3D
              rank={currentRank}
              topPlace={topPlace}
              isEn={isEn}
              index={slide}
              onIndexChange={(idx) => {
                setSlide(idx);
                setPreviewStep(null);
              }}
              previewStep={previewStep}
              onPreviewStep={setPreviewStep}
              height="clamp(280px, 48vh, 480px)"
            />
            <div className="mx-auto mt-1 max-w-2xl px-4 text-center">
              <div className="text-[11px] font-black uppercase tracking-widest" style={{ color: light }}>
                {isEn ? lore.seaRegionEn : lore.seaRegionVi}
              </div>
              <p className="mt-0.5 text-xs text-slate-300">
                {missingStars > 0
                  ? isEn
                    ? `Opens at ${unlockStars} ★ in total, ${missingStars} ★ more than you have.`
                    : `Mở khi đạt tổng ${unlockStars} ★, bạn còn thiếu ${missingStars} ★.`
                  : isEn
                    ? lore.prestigeNoteEn
                    : lore.prestigeNoteVi}
              </p>
            </div>
            <div className="mx-auto mt-3 max-w-3xl px-6">
              <div className="relative h-2 w-full rounded-full bg-slate-950 ring-1 ring-slate-800">
                <div
                  className="absolute inset-0 rounded-full transition-[clip-path] duration-700"
                  style={{ background: ROAD_COLOURS, clipPath: `inset(0 ${100 - roadPct}% 0 0)` }}
                />
                {ROAD_TICKS.map((stars) => (
                  <span
                    key={stars}
                    className={`absolute top-1/2 h-3 w-0.5 -translate-y-1/2 rounded-full ${
                      currentRank.totalStars >= stars ? 'bg-white' : 'bg-slate-500'
                    }`}
                    style={{ left: `calc(${(stars / ROAD_END_STARS) * 100}% - 1px)` }}
                  />
                ))}
              </div>
              <div aria-hidden="true" className="relative mt-1 h-4 font-mono text-[10px] font-bold text-slate-400">
                {ROAD_TICKS.map((stars) => (
                  <span
                    key={stars}
                    className="absolute -translate-x-1/2 whitespace-nowrap"
                    style={{ left: `${(stars / ROAD_END_STARS) * 100}%` }}
                  >
                    {stars}★
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* Steps, rules and rewards of the emblem in the middle */}
          <section
            data-testid="rank-road-inspection-stage"
            className="relative overflow-hidden rounded-2xl border p-4 sm:p-5 shadow-[0_20px_55px_rgba(0,0,0,0.8)]"
            style={{
              borderColor: `${accent}85`,
              background: `radial-gradient(circle at 18% 35%, ${accent}26 0%, #0b1326 55%, #060913 100%)`,
            }}
          >
            <div className="space-y-4 min-w-0">
              <div className="min-w-0 space-y-3">
                {isTier ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-base sm:text-lg font-black text-white uppercase tracking-wide">
                        {isLegend
                          ? isEn
                            ? 'Legend: the emblem grows with your stars'
                            : 'Huyền Thoại: huy hiệu lớn dần theo số sao'
                          : isEn
                            ? `Six steps of ${tierLoc.metal}`
                            : `Sáu bước của hạng ${tierLoc.metal}`}
                      </h3>
                      <span className="text-[11px] font-semibold text-slate-300">
                        {isEn ? 'Pick one to see it in 3D' : 'Bấm vào một huy hiệu để xem 3D'}
                      </span>
                    </div>
                    <div className={`grid gap-2 pt-1.5 ${isLegend ? 'grid-cols-4 sm:grid-cols-7' : 'grid-cols-3 sm:grid-cols-6'}`}>
                      {Array.from({ length: DIVISIONS_PER_TIER }, (_, step) => {
                        const look = slide * DIVISIONS_PER_TIER + step;
                        const from = unlockStars + step * STARS_PER_DIVISION;
                        const state = look === currentRank.look ? 'now' : look < currentRank.look ? 'done' : 'ahead';
                        return (
                          <RankLookCard
                            key={look}
                            look={look}
                            note={isLegend ? `★ × ${LEGEND_LOOK_STARS[step]}` : `${from}–${from + STARS_PER_DIVISION - 1}★`}
                            stars={isLegend ? undefined : state === 'now' ? currentRank.stars6 : state === 'done' ? STARS_PER_DIVISION : 0}
                            state={state}
                            active={previewStep === step}
                            isEn={isEn}
                            onClick={() => setPreviewStep(step)}
                          />
                        );
                      })}
                      {isLegend && (
                        <RankLookCard
                          look={WORLD_KING_LOOK}
                          note={`★ × ${WORLD_KING_ABOVE_STARS + 1}`}
                          state={currentRank.isWorldKing ? 'now' : 'ahead'}
                          active={false}
                          isEn={isEn}
                          onClick={() => {
                            setSlide(WORLD_KING_SLIDE);
                            setPreviewStep(null);
                          }}
                        />
                      )}
                    </div>
                  </>
                ) : isTopSlide ? (
                  <div className="flex flex-col items-center gap-3 rounded-2xl border border-cyan-300/25 bg-[#071624]/80 px-4 py-6 text-center">
                    <span className="font-display text-2xl font-black uppercase" style={metalText(crest)}>
                      {topPlace !== null ? getTopRankName(topPlace, lang) : TOP_RANK_FULL_NAME[lang]}
                    </span>
                    <p className="max-w-lg text-sm text-slate-200">
                      {topPlace !== null
                        ? isEn
                          ? `You hold place ${topPlace} with ${getRankName(currentRank, lang)}. Every ranked win counts towards keeping it.`
                          : `Bạn đang giữ hạng ${topPlace} với bậc ${getRankName(currentRank, lang)}. Mỗi trận thắng đấu hạng đều giúp giữ vững vị trí.`
                        : isEn
                          ? `Climb into the first ${TOP_RANK_SIZE} of the rank board and this name replaces the one of your tier.`
                          : `Leo vào ${TOP_RANK_SIZE} người đầu bảng xếp hạng, tên này sẽ thay cho tên bậc của bạn.`}
                    </p>
                    <button
                      type="button"
                      data-testid="rank-road-open-board-btn"
                      onClick={onOpenLeaderboard}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-300 to-cyan-400 px-4 py-2.5 text-xs font-black text-stone-950 shadow transition hover:brightness-110 cursor-pointer whitespace-nowrap"
                    >
                      <Trophy className="w-4 h-4 shrink-0" />
                      <span>{isEn ? 'Open the rank board' : 'Mở bảng xếp hạng'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-3 rounded-2xl border border-amber-200/25 bg-[#0c1530]/80 px-4 py-6 text-center">
                    <span className="font-display text-2xl font-black uppercase" style={metalText(crest)}>
                      {WORLD_KING_NAME[lang]}
                    </span>
                    <p className="max-w-lg text-sm text-slate-200">
                      {isEn
                        ? `Reach Legend at ${LEGEND_START_STARS} ★, then collect more than ${WORLD_KING_ABOVE_STARS} Legend stars.`
                        : `Lên Huyền Thoại ở ${LEGEND_START_STARS} ★, rồi gom hơn ${WORLD_KING_ABOVE_STARS} sao Huyền Thoại.`}
                    </p>
                    <div className="w-full max-w-md">
                      <div className="flex justify-between font-mono text-xs font-black text-amber-200">
                        <span>{isEn ? 'Your Legend stars' : 'Sao Huyền Thoại của bạn'}</span>
                        <span>
                          {currentRank.legendStars} / {WORLD_KING_ABOVE_STARS + 1}
                        </span>
                      </div>
                      <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-950 ring-1 ring-slate-700">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-200"
                          style={{ width: `${Math.min(100, (currentRank.legendStars / (WORLD_KING_ABOVE_STARS + 1)) * 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Rules & Prestige Unlock Box */}
              <div className="min-w-0 space-y-2.5 rounded-2xl border border-white/10 bg-[#070c18] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-black text-amber-300 uppercase tracking-wider">
                    <ShieldCheck className="w-4 h-4 text-cyan-300 shrink-0" />
                    <span>{isEn ? lore.difficultyLabelEn : lore.difficultyLabelVi}</span>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenRewards}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 px-3.5 py-2 text-xs font-black text-stone-950 shadow cursor-pointer whitespace-nowrap"
                  >
                    <Gift className="w-4 h-4 shrink-0" />
                    <span>{isEn ? 'See rank chests →' : 'Xem rương hạng →'}</span>
                  </button>
                </div>
                <div className={`grid gap-2.5 ${isTier ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
                  <div className="rounded-xl border border-slate-800 bg-[#0b1326] p-2.5 text-xs text-slate-200 leading-relaxed">
                    <div className="font-bold text-rose-300 mb-0.5">
                      {isTier
                        ? isEn
                          ? 'Stars at stake:'
                          : 'Quy tắc cộng trừ sao:'
                        : isEn
                          ? 'How the title is lost:'
                          : 'Khi nào mất danh hiệu:'}
                    </div>
                    {isEn ? lore.starLossRuleEn : lore.starLossRuleVi}
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-[#0b1326] p-2.5 text-xs text-slate-200 leading-relaxed">
                    <div className="font-bold text-cyan-300 mb-0.5">
                      {isTopSlide
                        ? isEn
                          ? 'Conditions:'
                          : 'Điều kiện:'
                        : isEn
                          ? 'Floor and shield:'
                          : 'Sàn bậc và khiên bảo hộ:'}
                    </div>
                    {isEn ? lore.protectionRuleEn : lore.protectionRuleVi}
                  </div>

                  {isTier && (
                    <div className="rounded-xl border border-amber-400/35 bg-amber-950/25 p-2.5 space-y-1.5">
                      <div className="text-[11px] font-black text-amber-200 uppercase">
                        {isEn ? 'Monthly chest' : 'Rương tháng của hạng này'}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-black">
                        <span className="inline-flex items-center gap-1 rounded-md bg-cyan-950/80 border border-cyan-400/40 px-2 py-0.5 text-cyan-200">
                          <Gem className="w-3 h-3 text-cyan-300" />+
                          {tier.seasonRewardDiamonds.toLocaleString('en-US')}{' '}
                          {isEn ? 'Gems' : 'KC'}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-950/80 border border-amber-400/40 px-2 py-0.5 text-amber-200">
                          <Coins className="w-3 h-3 text-amber-300" />+
                          {tier.seasonRewardGold.toLocaleString('en-US')}{' '}
                          {isEn ? 'Gold' : 'Vàng'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300">
                        {isEn ? 'If this is your best rank of the month.' : 'Nếu đây là hạng cao nhất của bạn trong tháng.'}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

// ==================== VIEW 4: WAITING ROOM ('WAITING_ROOM') ====================

interface NormalizedRoomSeatOccupant {
  uid: string;
  username: string;
  fighterId: FighterId;
  bountyElo: number;
  rankTier: BountyRankTier;
  rankedRp: number | null;
  topPlace: number | null;
  team: 1 | 2;
  slot: number;
  isBot: boolean;
  isHost: boolean;
}

function resolveSafeFighter(raw: unknown): FighterId {
  if (typeof raw === 'string' && raw in FIGHTER_CATALOG) {
    return raw as FighterId;
  }
  return 'luffy';
}

export interface RankedWaitingRoomScreenProps {
  isEn: boolean;
  profile: ClientUserProfile | null;
  rtState: RealtimeStateSnapshot;
  activeRoomCode: string | null;
  activeRoomMode: OnlineQueueMode;
  captains: SocialCaptainItem[];
  loadingFriends: boolean;
  invitedUids: Record<string, 'INVITED' | 'LINK_COPIED'>;
  copiedRoomCode: boolean;
  addFriendInput: string;
  addingFriendBusy: boolean;
  feedbackBanner: { text: string; tone: 'emerald' | 'amber' | 'rose' } | null;
  isSearchingMatch: boolean;
  squadQueueTelemetry?: {
    isQueuing: boolean;
    queueElapsedSec: number;
    estimatedAutoFillSec: number;
  } | null;
  onCancelSquadQueue?: () => void;
  onDismissFeedback: () => void;
  onLeaveAndBack: () => void;
  onSwitchRoomMode: (mode: RankedQueueMode) => void;
  onCopyRoomCode: () => void;
  onCopyRoomInviteUrl: () => void;
  onRefreshFriends: () => void;
  onInviteCaptain: (captain: SocialCaptainItem) => void;
  onAddFriendInputChange: (val: string) => void;
  onAddFriendSubmit: (targetOverride?: string) => void;
  onStartSquadMatchmaking: (opts: { autoFill: boolean }) => void;
  onOpenShipDock?: () => void;
}

export const RankedWaitingRoomScreen: React.FC<RankedWaitingRoomScreenProps> = ({
  isEn,
  profile,
  rtState,
  activeRoomCode,
  activeRoomMode,
  captains,
  loadingFriends,
  invitedUids,
  copiedRoomCode,
  addFriendInput,
  addingFriendBusy,
  feedbackBanner,
  isSearchingMatch,
  squadQueueTelemetry,
  onCancelSquadQueue,
  onDismissFeedback,
  onLeaveAndBack,
  onSwitchRoomMode,
  onCopyRoomCode,
  onCopyRoomInviteUrl,
  onRefreshFriends,
  onInviteCaptain,
  onAddFriendInputChange,
  onAddFriendSubmit,
  onStartSquadMatchmaking,
  onOpenShipDock,
}) => {
  const [friendTab, setFriendTab] = useState<'ONLINE' | 'OFFLINE' | 'ALL'>('ONLINE');
  const inviteInputRef = useRef<HTMLInputElement | null>(null);

  // Yield cleanly when OnlineDraftOverlay's Matched VS Clash Banner & 30s Fighter Draft or Combat starts!
  const hasLiveDraftOrMatch = Boolean(rtState.draftState || rtState.activeMatchStart);

  const canonicalRoomMode = normalizeOnlineQueueMode(activeRoomMode);
  const normalizedMode: RankedQueueMode =
    canonicalRoomMode === 'TREASURE_RUSH_2V2' || canonicalRoomMode === 'RANKED_3V3'
      ? canonicalRoomMode
      : 'RANKED_1V1';

  const modeSpec =
    RANKED_MODE_SPECS.find((m) => m.id === normalizedMode) ?? RANKED_MODE_SPECS[0];

  const hostSummary: PlayerPublicSummary = useMemo(
    () =>
      rtState.privateRoom?.host ?? {
        uid: profile?.uid ?? 'host_local',
        username: profile?.username ?? (isEn ? 'Room Host Captain' : 'Thuyền Trưởng Chủ Phòng'),
        bountyElo: profile?.bountyElo ?? INITIAL_BOUNTY_ELO,
        rankTier: profile?.rankTier ?? 'ROOKIE',
        wins: profile?.wins ?? 0,
        matchesPlayed: profile?.matchesPlayed ?? 0,
        winStreak: profile?.winStreak ?? 0,
        showcaseFighterId: profile?.showcaseFighterId ?? 'luffy',
        showcaseSkinId: profile?.showcaseSkinId ?? 'skin_default',
        posterFrameId: profile?.posterFrameId ?? 'frame_default',
        isVip: Boolean(profile?.vipActive),
      },
    [profile, rtState.privateRoom?.host]
  );

  const isRoomHost =
    !rtState.privateRoom?.host?.uid ||
    !profile?.uid ||
    rtState.privateRoom.host.uid === profile.uid;

  const myModeRp = readRankedRp(profile?.rankedRp, normalizedMode);
  const myTopPlace = readTopPlace(profile?.topRank);

  const occupants: NormalizedRoomSeatOccupant[] = useMemo(() => {
    const rawList =
      rtState.privateRoomParticipants && rtState.privateRoomParticipants.length > 0
        ? rtState.privateRoomParticipants
        : rtState.privateRoom?.participants && rtState.privateRoom.participants.length > 0
          ? rtState.privateRoom.participants
          : null;

    if (!rawList || rawList.length === 0) {
      return [
        {
          uid: hostSummary.uid,
          username: hostSummary.username,
          fighterId: hostSummary.showcaseFighterId,
          bountyElo: hostSummary.bountyElo,
          rankTier: hostSummary.rankTier,
          rankedRp: myModeRp,
          topPlace: myTopPlace,
          team: 1,
          slot: 1,
          isBot: false,
          isHost: true,
        },
      ];
    }

    return rawList.map((p, idx) => {
      const rec = p as unknown as Record<string, unknown>;
      const isHost = p.uid === hostSummary.uid || idx === 0;
      const bounty = Math.max(
        0,
        Number(p.bountyElo ?? INITIAL_BOUNTY_ELO) || INITIAL_BOUNTY_ELO
      );
      const isMe = p.uid === profile?.uid;
      return {
        uid: p.uid,
        username: p.username,
        fighterId: resolveSafeFighter(p.fighterId),
        bountyElo: bounty,
        rankTier: calculateBountyRankTier(bounty),
        rankedRp: isMe ? myModeRp : readRankedRp(rec.rankedRp, normalizedMode),
        topPlace: isMe ? myTopPlace : readTopPlace(rec.topRank),
        team: p.team === 2 ? 2 : 1,
        slot: p.slot ?? idx + 1,
        isBot: Boolean(p.isBot),
        isHost,
      };
    });
  }, [
    hostSummary,
    myModeRp,
    myTopPlace,
    normalizedMode,
    profile?.uid,
    rtState.privateRoom?.participants,
    rtState.privateRoomParticipants,
  ]);

  // Waiting Seat Mapping tailored strictly to Own Team (NEVER opponent slots):
  // - RANKED_1V1: 1/1 Solo Captain Seat (opponent matched automatically upon entering match)
  // - TREASURE_RUSH_2V2: 2 Own-Team Squad Seats
  // - RANKED_3V3: 5 Own-Team Squad Seats (10 seats in the match, [BOT]s take the ones nobody fills)
  const totalSeats: 1 | 2 | 3 | 5 =
    normalizedMode === 'RANKED_1V1' ? 1 : modeSpec.waitingSeatsCount;

  const primarySeats: Array<NormalizedRoomSeatOccupant | null> = useMemo(() => {
    if (normalizedMode === 'RANKED_1V1') {
      return [occupants[0] ?? null];
    }
    const blueTeam = occupants.filter((o) => o.team === 1);
    const pool = blueTeam.length > 0 ? blueTeam : occupants;
    return Array.from({ length: totalSeats }).map((_, idx) => pool[idx] ?? null);
  }, [normalizedMode, occupants, totalSeats]);

  const filledSeats = primarySeats.filter((s) => s !== null).length;
  const isRoomFull = filledSeats >= totalSeats;

  const onlineCaptains = useMemo(() => captains.filter((c) => c.isOnline), [captains]);
  const offlineCaptains = useMemo(() => captains.filter((c) => !c.isOnline), [captains]);
  const displayedCaptains =
    friendTab === 'ONLINE'
      ? onlineCaptains
      : friendTab === 'OFFLINE'
        ? offlineCaptains
        : captains;

  if (hasLiveDraftOrMatch) {
    return null;
  }

  const qStatusExt = rtState.queueStatus as
    | (NonNullable<RealtimeStateSnapshot['queueStatus']> & {
        foundCount?: number;
        requiredCount?: number;
        queueLockRemainingSec?: number;
      })
    | null;
  const isMoba3v3Queue =
    (qStatusExt ? normalizeOnlineQueueMode(qStatusExt.mode) === 'RANKED_3V3' : false) ||
    normalizedMode === 'RANKED_3V3';
  const mobaFoundCount = Math.max(1, qStatusExt?.foundCount ?? filledSeats);
  const mobaRequiredCount = qStatusExt?.requiredCount ?? 10;
  const mobaQueueLockSec = Math.max(0, qStatusExt?.queueLockRemainingSec ?? 0);
  const queuingNow =
    Boolean(rtState.queueStatus) ||
    Boolean(squadQueueTelemetry?.isQueuing) ||
    isSearchingMatch;
  const liveQueueElapsedSec =
    rtState.queueStatus?.elapsedSec ?? squadQueueTelemetry?.queueElapsedSec ?? 0;
  const liveAutoFillEtaSec = isMoba3v3Queue ? undefined : squadQueueTelemetry?.estimatedAutoFillSec;
  const displayRoomCode = activeRoomCode ?? '.....';

  const renderWaitingSeatCard = (
    occupant: NormalizedRoomSeatOccupant | null,
    seatIndex: number
  ) => {
    const seatNumber = seatIndex + 1;
    const seatHeaderLabel =
      normalizedMode === 'RANKED_1V1'
        ? isEn
          ? '1/1 SEAT · SOLO RANKED CAPTAIN'
          : '1/1 GHẾ · ĐẤU ĐƠN HẠNG'
        : seatNumber === 1
          ? isEn
            ? 'YOUR TEAM SEAT #1 · CAPTAIN'
            : 'GHẾ #1 · ĐỘI TRƯỞNG ĐỘI CỦA BẠN'
          : isEn
            ? `YOUR TEAM SEAT #${seatNumber} · ALLY`
            : `GHẾ #${seatNumber} · CHIẾN HỮU ĐỘI CỦA BẠN`;

    if (occupant) {
      const fighterMeta = FIGHTER_CATALOG[occupant.fighterId] ?? FIGHTER_CATALOG.luffy;
      const tierMeta = getBountyTierMeta(occupant.rankTier);

      return (
        <div
          key={`waiting_seat_${seatNumber}`}
          data-testid={`waiting-room-seat-${seatNumber}`}
          className="relative min-w-0 overflow-hidden rounded-2xl border-2 border-amber-400/75 bg-gradient-to-b from-[#131f3b] via-[#0d152b] to-[#080d1b] p-4 flex flex-col justify-between gap-3 shadow-[0_14px_35px_rgba(0,0,0,0.65)]"
        >
          <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase tracking-wider">
            <span className="text-cyan-300 truncate">{seatHeaderLabel}</span>
            {occupant.isHost ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-black text-stone-950 shrink-0">
                <Crown className="w-3 h-3" />
                {isEn ? 'HOST' : 'CHỦ PHÒNG'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-black text-emerald-200 shrink-0">
                <Check className="w-3 h-3" />
                {isEn ? 'READY' : 'SẴN SÀNG'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative h-20 w-20 sm:h-24 sm:w-20 shrink-0 overflow-hidden rounded-xl border-2 border-amber-300 bg-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.28)]">
              <CharacterPortrait id={occupant.fighterId} className="w-full h-full" />
              <span className="absolute bottom-0 inset-x-0 bg-black/80 py-0.5 text-center font-mono text-[9px] font-black text-amber-300">
                {fighterMeta.tier}
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="truncate font-display text-base sm:text-lg font-black text-white">
                <PlayerTag name={occupant.username} />
              </div>
              <div
                className="text-xs font-bold truncate"
                style={{ color: tierMeta.accentHex }}
              >
                {isEn ? tierMeta.titleEn : tierMeta.titleVi}
              </div>
              <div className="font-mono text-xs font-bold text-amber-300">
                {formatBountyCompact(occupant.bountyElo)}
              </div>
              <div className="text-[11px] font-semibold text-slate-300 truncate">
                {getShortFighterName(occupant.fighterId, isEn ? 'en' : 'vi')}
              </div>
            </div>

            {occupant.rankedRp !== null && (
              <div className="shrink-0">
                <RankEmblem rp={occupant.rankedRp} topPlace={occupant.topPlace} size="md" showLabel isEn={isEn} />
              </div>
            )}
          </div>
        </div>
      );
    }

    return (
      <button
        key={`waiting_seat_empty_${seatNumber}`}
        type="button"
        data-testid={`waiting-room-seat-${seatNumber}`}
        onClick={() => {
          setFriendTab('ONLINE');
          inviteInputRef.current?.focus();
        }}
        className="group relative min-w-0 overflow-hidden rounded-2xl border-2 border-dashed border-cyan-400/45 hover:border-amber-300 bg-[#081022]/85 hover:bg-[#0d1830] p-4 text-left flex flex-col justify-between gap-3 transition-all cursor-pointer"
      >
        <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase tracking-wider">
          <span className="text-cyan-300/85 truncate">{seatHeaderLabel}</span>
          <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[9px] font-bold text-slate-400">
            {isEn ? 'EMPTY SEAT' : 'GHẾ TRỐNG'}
          </span>
        </div>

        <div className="flex items-center gap-3.5 py-2 min-w-0">
          <div className="h-20 w-20 shrink-0 rounded-xl border border-amber-400/40 bg-amber-500/10 group-hover:bg-amber-400/20 flex items-center justify-center text-amber-300 transition-colors">
            <UserPlus className="w-8 h-8 animate-pulse" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="font-display text-base font-black text-amber-200 group-hover:text-amber-100">
              {isEn
                ? `+ Invite Friend to Seat #${seatNumber}`
                : `+ Mời Bạn Vào Ghế #${seatNumber}`}
            </div>
            <p className="text-[11px] text-slate-400 leading-snug">
              {queuingNow
                ? isEn
                  ? 'Auto-filling seat...'
                  : 'Đang tự động ghép...'
                : isEn
                  ? 'Invite on right or Force Start to auto-fill'
                  : 'Mời ở cột phải hoặc bấm Vào Luôn để tự ghép'}
            </p>
          </div>
        </div>
      </button>
    );
  };

  const content = (
    <div
      data-testid="ranked-waiting-room-screen"
      className="fixed inset-0 z-[54] pointer-events-auto flex flex-col bg-[#050812]/98 text-slate-100 overflow-hidden"
    >
      {/* Top Command Bar */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-gradient-to-r from-[#080e1f] via-[#101933] to-[#080e1f] border-b border-amber-400/35 shadow-lg">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <button
            type="button"
            data-testid="ranked-waiting-room-leave-btn"
            onClick={onLeaveAndBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/45 bg-rose-950/50 hover:bg-rose-900/70 px-3.5 py-2 text-xs font-extrabold text-rose-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? '← Leave Room & Back' : '← Rời Phòng & Quay Lại'}</span>
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 border border-amber-400/45 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-300">
                <Users className="w-3 h-3" />
                {isEn ? 'FLEET WAITING ROOM' : 'PHÒNG CHỜ HẠM ĐỘI'}
              </span>
              <span className="text-xs font-bold text-cyan-200">
                {isEn ? modeSpec.cardHeadlineEn : modeSpec.cardHeadlineVi}
              </span>
            </div>
            <h1 className="font-display text-lg sm:text-2xl font-black text-white uppercase tracking-wide truncate">
              {isEn
                ? 'Squad Waiting Seats & Matchmaking Deck'
                : 'Ghế Chờ Đội Hình & Triệu Tập Chiến Hữu'}
            </h1>
          </div>
        </div>

        {/* Mode Switcher for Host + Copy Room Code Pill */}
        <div className="flex flex-wrap items-center gap-2 max-w-full shrink-0">
          {isRoomHost && (
            <div className="inline-flex items-center rounded-xl border border-slate-700 bg-[#070c19] p-1 gap-1 max-w-full overflow-x-auto no-scrollbar *:shrink-0">
              {RANKED_MODE_SPECS.map((m) => {
                const active = normalizedMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSwitchRoomMode(m.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-amber-400 text-stone-950 font-black'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {isEn ? m.shortLabelEn : m.shortLabelVi}
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            data-testid="waiting-room-code-badge"
            onClick={onCopyRoomCode}
            className="inline-flex items-center gap-2 rounded-xl border border-amber-400/60 bg-amber-500/15 hover:bg-amber-500/25 px-3.5 py-2 text-xs font-black text-amber-200 cursor-pointer whitespace-nowrap"
          >
            <span className="font-mono tracking-wider">
              {isEn ? `Room Code: ${displayRoomCode}` : `Mã Phòng: ${displayRoomCode}`}
            </span>
            <Copy className="w-3.5 h-3.5 text-amber-300" />
          </button>
        </div>
      </header>

      {/* Main Split Workspace: Center Stage Waiting Seats (8 Cols) + Right Friends Invite Sidebar (4 Cols) */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 grid grid-cols-1 xl:grid-cols-12 gap-5 min-h-0">
        {/* Center Stage: Visual Waiting Seats */}
        <section className="xl:col-span-8 min-w-0 flex flex-col justify-between gap-4 rounded-2xl border border-amber-400/25 bg-gradient-to-b from-[#0b1327] via-[#080e1d] to-[#060914] p-4 sm:p-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-amber-300 shrink-0" />
                <h2 className="font-display text-base sm:text-lg font-black text-white uppercase tracking-wide">
                  {normalizedMode === 'RANKED_1V1'
                    ? isEn
                      ? '1/1 Seat · Solo Ranked Deck'
                      : '1/1 Ghế · Đấu Đơn Hạng'
                    : normalizedMode === 'TREASURE_RUSH_2V2'
                      ? isEn
                        ? 'Your 2vs2 Blue Squad Seats (2 Seats)'
                        : 'GHẾ CHIẾN HỮU ĐỘI CỦA BẠN (2vs2)'
                      : isEn
                        ? 'Your 5vs5 Blue Squad Seats (5 Seats)'
                        : 'GHẾ CHIẾN HỮU ĐỘI CỦA BẠN (5vs5)'}
                </h2>
              </div>

              <span className="rounded-full border border-cyan-400/45 bg-cyan-950/50 px-3 py-0.5 font-mono text-xs font-black text-cyan-200">
                {isEn
                  ? `Filled Seats: ${filledSeats} / ${totalSeats}`
                  : `Ghế Đã Ngồi: ${filledSeats} / ${totalSeats} Ghế`}
              </span>
            </div>

            {feedbackBanner && (
              <div
                className={`rounded-xl border px-3.5 py-2 text-xs font-bold flex items-center justify-between gap-2 ${
                  feedbackBanner.tone === 'emerald'
                    ? 'border-emerald-400/60 bg-emerald-950/60 text-emerald-200'
                    : feedbackBanner.tone === 'amber'
                      ? 'border-amber-400/60 bg-amber-950/60 text-amber-200'
                      : 'border-rose-400/60 bg-rose-950/60 text-rose-200'
                }`}
              >
                <span>{feedbackBanner.text}</span>
                <button
                  type="button"
                  onClick={onDismissFeedback}
                  className="text-[11px] underline cursor-pointer shrink-0"
                >
                  {isEn ? 'Close' : 'Đóng'}
                </button>
              </div>
            )}

            {queuingNow && (
              <div className="rounded-xl border border-amber-400/65 bg-gradient-to-r from-amber-500/20 via-cyan-500/15 to-amber-500/20 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs font-bold text-amber-100">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Radio className="w-4 h-4 text-amber-300 animate-ping shrink-0" />
                  <span>
                    {isMoba3v3Queue
                      ? mobaQueueLockSec > 0
                        ? isEn
                          ? `Queue locked (${mobaQueueLockSec}s remaining) due to ready-check decline/timeout.`
                          : `Hàng chờ đang bị khóa (${mobaQueueLockSec}s) do từ chối hoặc quá giờ xác nhận.`
                        : isEn
                          ? `Found ${mobaFoundCount}/${mobaRequiredCount} players · players first, then [BOT]s · ${liveQueueElapsedSec}s`
                          : `Đã tìm thấy ${mobaFoundCount}/${mobaRequiredCount} người chơi · ưu tiên người thật, thiếu có [BOT] · ${liveQueueElapsedSec}s`
                      : isEn
                        ? `Matchmaking active (${liveQueueElapsedSec}s)${
                            typeof liveAutoFillEtaSec === 'number' && liveAutoFillEtaSec > 0
                              ? ` · Auto-filling remaining slots in ${liveAutoFillEtaSec}s`
                              : ''
                          } — searching teammates & opponents...`
                        : `Đang ghép trận (${liveQueueElapsedSec}s)${
                            typeof liveAutoFillEtaSec === 'number' && liveAutoFillEtaSec > 0
                              ? ` · Tự động lấp đầy ghế sau ${liveAutoFillEtaSec}s`
                              : ''
                          } — hệ thống đang tìm đồng đội & đối thủ tương xứng Rank...`}
                  </span>
                </div>
                {onCancelSquadQueue && (
                  <button
                    type="button"
                    onClick={onCancelSquadQueue}
                    className="rounded-lg border border-rose-400/50 bg-rose-950/60 hover:bg-rose-900/80 px-2.5 py-1 text-[11px] font-bold text-rose-200 cursor-pointer shrink-0"
                  >
                    {isEn ? 'Cancel Queue' : 'Dừng Tìm'}
                  </button>
                )}
              </div>
            )}

            {/* Mode-Specific Own-Team Waiting Stage (NEVER show opponent slots) */}
            {normalizedMode === 'RANKED_1V1' ? (
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-amber-400/45 bg-amber-500/12 px-3 py-1.5 text-[11px] font-bold text-amber-200">
                  <Shield className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>{isEn ? '⏱️ Unlimited Time (∞)' : '⏱️ Không Giới Hạn (∞)'}</span>
                  <span className="text-amber-400/50">·</span>
                  <span className="text-rose-200">
                    {isEn ? '💥 KO to Win' : '💥 Hết HP Là Thắng'}
                  </span>
                  <span className="text-amber-400/50">·</span>
                  <span className="text-slate-200">
                    {isEn ? '🛡️ Parry & Haki Dodge' : '🛡️ Phản Đòn & Né Haki'}
                  </span>
                  <span className="text-amber-400/50">·</span>
                  <span className="text-cyan-200">
                    {isEn ? '⭐ 3 Wins = +1★' : '⭐ 3 Thắng = +1★'}
                  </span>
                </div>
                <div className="w-full">{renderWaitingSeatCard(primarySeats[0], 0)}</div>
              </div>
            ) : (
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-black uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-cyan-300" />
                    <span>
                      {isEn
                        ? `YOUR TEAM SQUAD SEATS (${filledSeats}/${totalSeats})`
                        : `GHẾ CHIẾN HỮU ĐỘI CỦA BẠN (${filledSeats}/${totalSeats} GHẾ)`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {(normalizedMode === 'TREASURE_RUSH_2V2'
                      ? isEn
                        ? [
                            '⏱️ Unlimited Time (∞)',
                            '🏰 Destroy Nexus · Respawn',
                            '🚩 3 Nodes A·B·C',
                            '⭐ 2 Wins = +1★',
                          ]
                        : [
                            '⏱️ Không Giới Hạn (∞)',
                            '🏰 Phá Trụ Chính · Hồi Sinh',
                            '🚩 3 Đài A·B·C',
                            '⭐ 2 Thắng = +1★',
                          ]
                      : isEn
                        ? [
                            '👥 5v5 · [BOT]s fill in',
                            '🗺️ 3-Lane Grand Line Rift',
                            '🏰 20 Towers · 🌫️ Fog of War',
                            '⚔️ K/D/A · Destroy Nexus',
                          ]
                        : [
                            '👥 5v5 · Thiếu người có [BOT]',
                            '🗺️ 3 Đường Grand Line Rift',
                            '🏰 20 Trụ · 🌫️ Sương Mù',
                            '⚔️ K/D/A · Phá Trụ Chính',
                          ]
                    ).map((badge) => (
                      <span
                        key={badge}
                        className="rounded-md border border-cyan-400/35 bg-[#071326] px-2 py-0.5 text-[10px] font-bold text-cyan-100 whitespace-nowrap"
                      >
                        {badge}
                      </span>
                    ))}
                  </div>
                </div>
                <div
                  className={`grid gap-3 ${
                    totalSeats === 2
                      ? 'grid-cols-1 md:grid-cols-2'
                      : 'grid-cols-1 md:grid-cols-3'
                  }`}
                >
                  {primarySeats.map((occ, idx) => renderWaitingSeatCard(occ, idx))}
                </div>
              </div>
            )}
          </div>

          {/* Live Squad WebRTC Voice Comms Bar (Den Den Mushi Team Mic) */}
          <TeamVoiceChatWidget
            variant="lobby"
            roomCodeOverride={activeRoomCode ?? rtState.privateRoom?.roomCode ?? null}
            language={isEn ? 'en' : 'vi'}
            forceShow
          />

          {/* Post-Ready Draft Notice (No pre-ready ship/hero selection in Waiting Room) */}
          <div
            data-testid="waiting-room-post-ready-draft-notice"
            className="rounded-xl border border-cyan-400/35 bg-[#071124] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="font-bold text-cyan-100 truncate">
                {isEn
                  ? 'Hero 3D Demo, Outfits, Support, Pet & Flagship open right after everyone is Ready.'
                  : 'Sẵn sàng xong sẽ mở Chọn Tướng 3D, Trang Phục, Bổ Trợ, Linh Vật & Chiến Hạm.'}
              </span>
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 shrink-0">
              {isEn ? 'Ready -> Hero 3D -> Ship' : 'Sẵn Sàng -> Tướng 3D -> Thuyền'}
            </span>
          </div>

          {/* Mode Star Shard Climb Reminder inside Waiting Room */}
          <div className="rounded-xl border border-amber-400/30 bg-[#060a14] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-amber-200">
              {isEn ? modeSpec.shardRuleEn : modeSpec.shardRuleVi}
            </span>
            <span className="text-slate-400">
              {isEn
                ? 'Fair-Play Standardized HP · 6 Shards = +1 Star ★'
                : 'Chuẩn Thi Đấu Công Bằng · Đủ 6 Ấn Chiến Công = +1 Sao ★'}
            </span>
          </div>
        </section>

        {/* Right Sidebar: Solo Ranked Rules (1v1) OR Teammate Invite Roster (2v2 / 5v5) */}
        <aside className="xl:col-span-4 min-w-0 rounded-2xl border border-cyan-400/30 bg-[#080e1d] p-4 flex flex-col gap-3.5">
          {normalizedMode === 'RANKED_1V1' ? (
            <div
              data-testid="solo-ranked-rules-card"
              className="flex-1 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
                    <h3 className="font-display text-sm sm:text-base font-black text-white uppercase tracking-wide">
                      {isEn
                        ? 'Solo Ranked Rules & Queue Ready'
                        : 'Luật Đấu Đơn 1vs1 & Sẵn Sàng'}
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-black text-emerald-200">
                    <Check className="w-3 h-3" />
                    {isEn ? 'QUEUE READY' : 'SẴN SÀNG'}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  <div className="rounded-xl border border-amber-400/40 bg-[#0c152b] p-3 flex items-center gap-3">
                    <span className="h-9 w-9 rounded-lg bg-amber-400/15 border border-amber-300/50 flex items-center justify-center text-amber-300 shrink-0">
                      <Star className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-amber-200">
                        {isEn ? '3 Wins = +1 Star ★' : 'Thắng 3 Trận = +1 Sao ★'}
                      </div>
                      <div className="text-[11px] text-slate-300">
                        {isEn ? '+2 Shards/win · 6 Shards = +1★' : '+2 Ấn/thắng · Đủ 6 Ấn = +1★'}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-cyan-400/40 bg-[#0c152b] p-3 flex items-center gap-3">
                    <span className="h-9 w-9 rounded-lg bg-cyan-400/15 border border-cyan-300/50 flex items-center justify-center text-cyan-300 shrink-0">
                      <Trophy className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-cyan-200">
                        {isEn ? '6★ Division Promotion' : '6★ Thăng Bậc Grand Line'}
                      </div>
                      <div className="text-[11px] text-slate-300">
                        {isEn ? 'Equal-rank fair-play matchmaking' : 'Tự ghép đối thủ ngang Rank'}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-emerald-400/40 bg-[#0c152b] p-3 flex items-center gap-3">
                    <span className="h-9 w-9 rounded-lg bg-emerald-400/15 border border-emerald-300/50 flex items-center justify-center text-emerald-300 shrink-0">
                      <Swords className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-emerald-200">
                        {isEn
                          ? '⏱️ Unlimited (∞) · KO to Win · 1,100 HP'
                          : '⏱️ Không Giới Hạn (∞) · Hết HP Là Thắng · 1,100 HP'}
                      </div>
                      <div className="text-[11px] text-slate-300">
                        {isEn
                          ? 'Perfect Guard +20% DMG · Haki Dodge · Counter-Shop'
                          : 'Perfect Guard +20% ST · Né Haki · Shop Khắc Chế'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-400/45 bg-emerald-950/35 px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-emerald-200">
                <span>{isEn ? '1/1 Captain Seat Locked' : 'Đã Vào 1/1 Ghế Thuyền Trưởng'}</span>
                <span className="font-mono text-amber-300">
                  {isEn ? 'Ready to Launch' : 'Bấm Bắt Đầu Bên Dưới'}
                </span>
              </div>
            </div>
          ) : (
            <>
              {/* Room Code & Share Link Card */}
              <div className="rounded-xl border border-amber-400/40 bg-[#0c152b] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {isEn ? 'TEAM SQUAD ROOM CODE' : 'MÃ PHÒNG GHÉP ĐỒNG ĐỘI'}
                    </div>
                    <div className="font-mono text-lg font-black tracking-widest text-amber-300">
                      #{displayRoomCode}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onCopyRoomInviteUrl}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 px-3 py-2 text-xs font-black text-stone-950 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>
                      {copiedRoomCode
                        ? isEn
                          ? 'Copied Link!'
                          : 'Đã Chép Link!'
                        : isEn
                          ? 'Copy Room Link'
                          : 'Chép Link Mời'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Friends Header + Online / Offline Tabs */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm sm:text-base font-black text-white uppercase tracking-wide">
                    {isEn ? 'Invite Teammates to Squad' : 'Mời Chiến Hữu Vào Đội'}
                  </h3>
                  <button
                    type="button"
                    onClick={onRefreshFriends}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 hover:border-cyan-400 px-2.5 py-1 text-[11px] font-bold text-cyan-200 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${loadingFriends ? 'animate-spin' : ''}`} />
                    <span>{isEn ? 'Refresh' : 'Làm mới'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      {
                        id: 'ONLINE' as const,
                        labelVi: `Bạn Bè Online (${onlineCaptains.length})`,
                        labelEn: `Online (${onlineCaptains.length})`,
                      },
                      {
                        id: 'OFFLINE' as const,
                        labelVi: `Bạn Bè Offline (${offlineCaptains.length})`,
                        labelEn: `Offline (${offlineCaptains.length})`,
                      },
                      {
                        id: 'ALL' as const,
                        labelVi: `Tất Cả (${captains.length})`,
                        labelEn: `All (${captains.length})`,
                      },
                    ] as const
                  ).map((tItem) => (
                    <button
                      key={tItem.id}
                      type="button"
                      onClick={() => setFriendTab(tItem.id)}
                      className={`rounded-lg border py-1.5 px-2 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                        friendTab === tItem.id
                          ? 'border-cyan-300 bg-cyan-500/20 text-cyan-100'
                          : 'border-slate-800 bg-[#060a14] text-slate-400 hover:text-white'
                      }`}
                    >
                      {isEn ? tItem.labelEn : tItem.labelVi}
                    </button>
                  ))}
                </div>

                {/* Quick Add Friend Input */}
                <div className="flex items-center gap-1.5">
                  <input
                    ref={inviteInputRef}
                    type="text"
                    data-testid="ranked-add-friend-input"
                    value={addFriendInput}
                    onChange={(e) => onAddFriendInputChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        onAddFriendSubmit();
                      }
                    }}
                    placeholder={
                      isEn ? 'Add friend by Name or Code...' : 'Kết bạn nhanh bằng Tên / Mã Hạm Đội...'
                    }
                    className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    data-testid="ranked-add-friend-btn"
                    disabled={addingFriendBusy || !addFriendInput.trim()}
                    onClick={() => onAddFriendSubmit()}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 px-2.5 py-1.5 text-xs font-black text-slate-950 cursor-pointer shrink-0"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Add' : 'Thêm'}</span>
                  </button>
                </div>
              </div>

              {/* Friends Invite Roster */}
              <div
                data-testid="ranked-friends-grid"
                className="flex-1 overflow-y-auto space-y-2 pr-1 min-h-[200px]"
              >
                {displayedCaptains.length === 0 ? (
                  <div className="rounded-xl border border-slate-800 bg-[#060a14] p-5 text-center text-xs text-slate-400">
                    {isEn
                      ? 'No captains in this tab yet. Add a friend above!'
                      : 'Chưa có thuyền trưởng nào trong mục này. Hãy nhập tên kết bạn phía trên!'}
                  </div>
                ) : (
                  displayedCaptains.map((cap) => {
                    const inviteState = invitedUids[cap.uid];
                    const cleanStatus = (isEn ? cap.statusLabelEn : cap.statusLabelVi).replace(
                      /^[^\p{L}\p{N}]+/u,
                      ''
                    );

                    return (
                      <div
                        key={cap.uid}
                        className="rounded-xl border border-slate-800 bg-[#0b1326] p-2.5 flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <div className="relative h-11 w-11 rounded-lg overflow-hidden border border-white/15 bg-slate-950 shrink-0">
                            <CharacterPortrait id={cap.fighterId} className="w-full h-full" />
                            <span
                              className={`absolute bottom-0.5 right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-slate-950 ${
                                cap.isOnline ? 'bg-emerald-400' : 'bg-slate-500'
                              }`}
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="truncate text-xs font-bold text-white">
                                <PlayerTag name={cap.username} />
                              </span>
                              {cap.isFriend && (
                                <span className="rounded bg-cyan-500/20 px-1.5 py-0.2 text-[9px] font-bold text-cyan-200 shrink-0">
                                  {isEn ? 'Friend' : 'Bạn Bè'}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 min-w-0 text-[10px] font-mono text-amber-300">
                              {cap.rankedRp !== null && (
                                <RankName rp={cap.rankedRp} topPlace={cap.topPlace} isEn={isEn} px={11} align="left" className="shrink-0" />
                              )}
                              <span className="truncate">{formatBountyCompact(cap.bountyElo)}</span>
                            </div>
                            <div
                              className={`text-[10px] font-semibold truncate ${
                                cap.isOnline ? 'text-emerald-300' : 'text-slate-400'
                              }`}
                            >
                              {cleanStatus}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {!cap.isFriend && (
                            <button
                              type="button"
                              onClick={() => onAddFriendSubmit(cap.username)}
                              title={isEn ? 'Add Friend' : 'Kết bạn'}
                              className="rounded-lg border border-slate-700 bg-slate-900 hover:border-emerald-400 p-1.5 text-slate-300 hover:text-emerald-300 cursor-pointer"
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {inviteState === 'INVITED' ? (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400 bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-black text-emerald-200 whitespace-nowrap">
                              <Check className="w-3 h-3" />
                              {isEn ? 'Invited' : 'Đã mời'}
                            </span>
                          ) : inviteState === 'LINK_COPIED' ? (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400 bg-amber-500/20 px-2.5 py-1.5 text-[11px] font-black text-amber-200 whitespace-nowrap">
                              <Check className="w-3 h-3" />
                              {isEn ? 'Link Copied' : 'Đã chép Link'}
                            </span>
                          ) : (
                            <button
                              type="button"
                              data-testid={`waiting-room-invite-btn-${cap.uid}`}
                              onClick={() => onInviteCaptain(cap)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-black cursor-pointer whitespace-nowrap ${
                                cap.isOnline
                                  ? 'bg-gradient-to-r from-emerald-400 to-cyan-400 hover:brightness-110 text-slate-950'
                                  : 'border border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200'
                              }`}
                            >
                              {cap.isOnline ? (
                                <Send className="w-3 h-3 shrink-0" />
                              ) : (
                                <Link2 className="w-3 h-3 shrink-0" />
                              )}
                              <span>{isEn ? 'Invite to Team' : 'Mời Vào Đội'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </aside>
      </div>

      {/* Bottom Dual Launch Bar (Exact User Logic!) */}
      <footer className="shrink-0 border-t border-amber-400/35 bg-[#070c19] px-4 sm:px-6 py-3.5 shadow-[0_-10px_30px_rgba(0,0,0,0.7)]">
        {isRoomHost ? (
          <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-3 items-stretch">
            {/* Button 1: Bắt Đầu Khi Đủ Ghế (Enabled ONLY when filledSeats >= totalSeats) */}
            <button
              type="button"
              data-testid="room-start-when-full-btn"
              disabled={!isRoomFull}
              onClick={() => {
                if (isRoomFull) {
                  onStartSquadMatchmaking({ autoFill: false });
                }
              }}
              className={`rounded-xl border px-4 py-3 flex flex-col items-center justify-center gap-0.5 transition-all ${
                isRoomFull
                  ? 'border-emerald-300 bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 hover:brightness-110 text-slate-950 shadow-[0_8px_24px_rgba(16,185,129,0.4)] cursor-pointer'
                  : 'border-slate-700/90 bg-slate-900/90 text-slate-400 opacity-85 cursor-not-allowed'
              }`}
            >
              <div className="inline-flex items-center gap-2 font-display text-sm sm:text-base font-black uppercase tracking-wider">
                {isRoomFull ? (
                  <Play className="w-4 h-4 shrink-0" />
                ) : (
                  <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                )}
                <span>
                  {isEn
                    ? `Start When Full (${filledSeats}/${totalSeats} Seats)`
                    : `Bắt Đầu Khi Đủ Ghế (${filledSeats}/${totalSeats} Ghế)`}
                </span>
              </div>
              <span
                className={`text-[11px] font-semibold ${
                  isRoomFull ? 'text-slate-900' : 'text-slate-400'
                }`}
              >
                {isRoomFull
                  ? isEn
                    ? 'All seats filled — Ready to launch squad battle!'
                    : 'Đã đủ ghế đội hình — Sẵn sàng xuất chiến ngay!'
                  : isEn
                    ? `Wait for ${filledSeats}/${totalSeats} seats (or click Force Start beside)`
                    : `Chờ đủ ${filledSeats}/${totalSeats} ghế để bắt đầu (hoặc bấm Vào Luôn bên cạnh)`}
              </span>
            </button>

            {/* Button 2: Vào Luôn — Tự Tìm Người Còn Lại (ALWAYS ENABLED for Room Host!) */}
            <button
              type="button"
              data-testid="room-force-autofill-btn"
              onClick={() => onStartSquadMatchmaking({ autoFill: true })}
              className="rounded-xl border border-amber-300/80 bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 px-4 py-3 flex flex-col items-center justify-center gap-0.5 text-stone-950 shadow-[0_8px_28px_rgba(245,158,11,0.45)] transition-transform active:scale-[0.99] cursor-pointer"
            >
              <div className="inline-flex items-center gap-2 font-display text-sm sm:text-base font-black uppercase tracking-wider">
                <Zap className="w-4 h-4 shrink-0" />
                <span>
                  {isEn
                    ? 'Force Start — Auto-Find Remaining Players'
                    : 'Vào Luôn — Tự Tìm Người Còn Lại'}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </div>
              <span className="text-[11px] font-bold text-stone-900/90">
                {normalizedMode === 'RANKED_3V3'
                  ? isEn
                    ? `Enter the 5v5 queue (${filledSeats}/${totalSeats} in party) · players first, [BOT]s take empty seats`
                    : `Vào hàng chờ 5v5 (${filledSeats}/${totalSeats} trong nhóm) · ưu tiên người thật, ghế trống có [BOT]`
                  : isEn
                    ? `Enter matchmaking immediately (${filledSeats}/${totalSeats} seats) & auto-fill remaining slots`
                    : `Vào hàng chờ ngay cả khi ${filledSeats}/${totalSeats} ghế · Tự tìm thêm đồng đội & đối thủ`}
              </span>
            </button>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto rounded-xl border border-cyan-400/40 bg-cyan-950/35 px-4 py-3 text-center text-xs font-bold text-cyan-100">
            {isEn
              ? `Seated in Room #${displayRoomCode} (${filledSeats}/${totalSeats} Seats) — Waiting for Host (${hostSummary.username}) to launch matchmaking...`
              : `Bạn đã ngồi vào ghế Phòng #${displayRoomCode} (${filledSeats}/${totalSeats} Ghế) — Đang chờ Chủ Phòng (${hostSummary.username}) bấm bắt đầu trận đấu...`}
          </div>
        )}
      </footer>
    </div>
  );

  if (typeof document !== 'undefined') {
    const mountTarget = document.querySelector('main') ?? document.body;
    return createPortal(content, mountTarget);
  }
  return content;
};

// ==================== PRESERVED MATCHED VS CLASH AVATAR OVERLAY ====================

export interface MatchedVsClashPlayer {
  uid: string;
  username: string;
  fighterId: FighterId;
  bountyElo: number;
  rankedRp: number | null;
  topPlace?: number | null;
  team: 1 | 2;
}

export const MatchedVsClashAvatarOverlay: React.FC<{
  open: boolean;
  isEn: boolean;
  mode: OnlineQueueMode;
  roomCode: string;
  players: MatchedVsClashPlayer[];
  myUid?: string | null;
  onDismiss: () => void;
}> = ({ open, isEn, mode, roomCode, players, myUid, onDismiss }) => {
  if (!open || players.length === 0) return null;

  const myEntry = players.find((p) => myUid && p.uid === myUid) ?? players[0];
  const myTeam = myEntry?.team ?? 1;
  const allies = players.filter((p) => p.team === myTeam);
  const rivals = players.filter((p) => p.team !== myTeam);

  const overlay = (
    <div
      data-testid="ranked-vs-clash-overlay"
      onClick={onDismiss}
      className="fixed inset-0 z-[72] pointer-events-auto flex flex-col items-center justify-center bg-[#050811]/95 p-4 sm:p-6 cursor-pointer"
    >
      <div className="w-full max-w-5xl flex flex-col items-center gap-5">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-300 bg-amber-500/20 px-4 py-1.5 text-xs font-black uppercase tracking-widest text-amber-200">
          <Zap className="w-4 h-4 text-amber-300" />
          <span>
            {isEn
              ? `MATCH FOUND · ROOM #${roomCode}`
              : `ĐÃ GHÉP ĐỦ ĐỘI HÌNH · PHÒNG #${roomCode} (${mode})`}
          </span>
        </div>

        <div className="w-full grid grid-cols-1 lg:grid-cols-11 items-center gap-4">
          <div className="lg:col-span-5 space-y-2.5">
            {allies.map((p) => (
              <div
                key={p.uid}
                className="rounded-2xl border-2 border-cyan-400/80 bg-[#0b1930] p-3 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-16 w-16 rounded-xl overflow-hidden border-2 border-amber-300 bg-slate-950 shrink-0">
                    <CharacterPortrait id={p.fighterId} className="w-full h-full" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-base font-black text-white truncate">
                      <PlayerTag name={p.username} />
                    </div>
                    <div className="font-mono text-xs text-amber-300">
                      {formatBountyCompact(p.bountyElo)}
                    </div>
                  </div>
                </div>
                {p.rankedRp !== null && <RankEmblem rp={p.rankedRp} topPlace={p.topPlace} size="sm" showLabel isEn={isEn} />}
              </div>
            ))}
          </div>

          <div className="lg:col-span-1 flex items-center justify-center">
            <ConquerorVsDividerSvg size="lg" />
          </div>

          <div className="lg:col-span-5 space-y-2.5">
            {rivals.map((p) => (
              <div
                key={p.uid}
                className="rounded-2xl border-2 border-rose-400/80 bg-[#241022] p-3 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-16 w-16 rounded-xl overflow-hidden border-2 border-rose-400 bg-slate-950 shrink-0">
                    <CharacterPortrait id={p.fighterId} className="w-full h-full" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-base font-black text-white truncate">
                      <PlayerTag name={p.username} />
                    </div>
                    <div className="font-mono text-xs text-amber-300">
                      {formatBountyCompact(p.bountyElo)}
                    </div>
                  </div>
                </div>
                {p.rankedRp !== null && <RankEmblem rp={p.rankedRp} topPlace={p.topPlace} size="sm" showLabel isEn={isEn} />}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    const mountTarget = document.querySelector('main') ?? document.body;
    return createPortal(overlay, mountTarget);
  }
  return overlay;
};

// ==================== SOLO FLAGSHIP PICKER & TEAM 2V2/5V5 SHIP VOTING COUNCIL ====================

export interface RoomShipChatMessage {
  id: string;
  senderUid: string;
  senderName: string;
  text: string;
  textEn?: string;
  suggestedShipId?: string | null;
  createdAtMs: number;
}

export interface ExtendedShipRoomFields {
  shipVotes?: Record<string, string>;
  selectedTeamShipId?: string;
  selectedTeamShipLevel?: number;
  shipChatMessages?: RoomShipChatMessage[];
}

export interface TeamShipMemberInput {
  uid: string;
  username: string;
  fighterId?: FighterId;
  bountyElo?: number;
  isBot?: boolean;
  ownedShips?: readonly string[];
  shipLevels?: Readonly<Record<string, number>>;
  equippedShipId?: string | null;
  equippedShipLevel?: number;
}

interface LiveOpsShipRoomBridge {
  equipShip?: (shipId: string) => Promise<unknown>;
  voteRoomShip?: (shipId: string) => unknown;
  sendRoomShipChat?: (text: string, suggestedShipId?: string | null) => unknown;
  onServerPacket?: (cb: (pkt: unknown) => void) => () => void;
}

const SHIP_TIER_PILL_CLASSES: Record<ExcitementTier, string> = {
  'SSS+': 'border-amber-300/80 bg-amber-400/20 text-amber-100',
  SSS: 'border-rose-400/70 bg-rose-500/20 text-rose-200',
  SS: 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200',
  S: 'border-sky-400/60 bg-sky-500/20 text-sky-200',
  A: 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200',
  B: 'border-slate-500/60 bg-slate-700/30 text-slate-200',
  C: 'border-slate-600/60 bg-slate-800/40 text-slate-300',
};

export function getShipCannonRoleMeta(
  archetype: ShipCannonArchetype,
  roleBadgeVi: string,
  isEn: boolean
): {
  Icon: React.ComponentType<{ className?: string }>;
  shortRoleLabel: string;
  fullRoleLabel: string;
  pillClass: string;
} {
  switch (archetype) {
    case 'HEAL_SPEED':
      return {
        Icon: Heart,
        shortRoleLabel: isEn ? 'HP HEAL & SPEED' : 'BUFF HP & TỐC ĐỘ',
        fullRoleLabel: isEn ? 'HP HEAL & SPEED BUFF' : roleBadgeVi,
        pillClass: 'border-emerald-400/65 bg-emerald-500/15 text-emerald-200',
      };
    case 'POISON_ARMOR_BREAK':
      return {
        Icon: Skull,
        shortRoleLabel: isEn ? 'POISON & ARMOR SHRED' : 'PHÁO ĐỘC & PHÁ GIÁP',
        fullRoleLabel: isEn ? 'VENOM TORPEDO & ARMOR BREAK' : roleBadgeVi,
        pillClass: 'border-lime-400/65 bg-lime-500/15 text-lime-200',
      };
    case 'ARMOR_SHIELD_QUAKE':
      return {
        Icon: Shield,
        shortRoleLabel: isEn ? 'SUPER ARMOR SHIELD' : 'BUFF SIÊU GIÁP',
        fullRoleLabel: isEn ? 'QUAKE STUN & 38% ARMOR SHIELD' : roleBadgeVi,
        pillClass: 'border-sky-400/65 bg-sky-500/15 text-sky-200',
      };
    case 'ATK_HAKI_BUFF':
      return {
        Icon: Flame,
        shortRoleLabel: isEn ? 'ATK & HAKI RAGE' : 'BUFF ATK & NỘ HAKI',
        fullRoleLabel: isEn ? '+30% ATK & HAKI RAGE SURGE' : roleBadgeVi,
        pillClass: 'border-rose-400/65 bg-rose-500/15 text-rose-200',
      };
    case 'BURN_POISON_DRAIN':
      return {
        Icon: Flame,
        shortRoleLabel: isEn ? 'BURN POISON & DRAIN' : 'ĐỘC LỬA HÚT MÁU',
        fullRoleLabel: isEn ? 'DUAL DOT & LIFE DRAIN' : roleBadgeVi,
        pillClass: 'border-pink-400/65 bg-pink-500/15 text-pink-200',
      };
    case 'HEAVY_GAON_CANNON':
      return {
        Icon: Crosshair,
        shortRoleLabel: isEn ? 'GAON CANNON AOE' : 'SIÊU PHÁO GAON',
        fullRoleLabel: isEn ? 'GAON CANNON HEAVY BARRAGE' : roleBadgeVi,
        pillClass: 'border-amber-300/75 bg-amber-400/20 text-amber-100',
      };
    case 'TRUE_CRIT_BARRAGE':
      return {
        Icon: Swords,
        shortRoleLabel: isEn ? 'ARMOR PIERCE & CRIT' : 'XUYÊN GIÁP & CHÍ MẠNG',
        fullRoleLabel: isEn ? '30% ARMOR PIERCE & +34% ATK' : roleBadgeVi,
        pillClass: 'border-orange-400/75 bg-orange-500/20 text-orange-100',
      };
    case 'THUNDER_STUN_COLOSSUS':
    default:
      return {
        Icon: Zap,
        shortRoleLabel: isEn ? 'THUNDER STUN & SHIELD' : 'HẮC LÔI TÊ LIỆT',
        fullRoleLabel: isEn ? 'RAGNAROK PARALYZE & GIANT ARMOR' : roleBadgeVi,
        pillClass: 'border-purple-400/75 bg-purple-500/20 text-purple-100',
      };
  }
}

interface CompactShipBuffChip {
  key: string;
  label: string;
  toneClass: string;
}

function buildCompactShipBuffChips(
  cannon: ShipActiveCannonSpec,
  isEn: boolean,
  maxItems = 3
): CompactShipBuffChip[] {
  const chips: CompactShipBuffChip[] = [];

  if (cannon.dotTotalMaxHpPct > 0) {
    chips.push({
      key: 'dot',
      label: isEn ? `☠️ DoT ${cannon.dotTotalMaxHpPct}%` : `☠️ Độc/Lửa ${cannon.dotTotalMaxHpPct}%`,
      toneClass: 'border-lime-400/45 bg-lime-950/55 text-lime-200',
    });
  }
  if (cannon.enemyDefShredPct >= 15) {
    chips.push({
      key: 'shred',
      label: isEn ? `🛡️ -${cannon.enemyDefShredPct}% DEF` : `🛡️ Phá ${cannon.enemyDefShredPct}% Giáp`,
      toneClass: 'border-fuchsia-400/45 bg-fuchsia-950/55 text-fuchsia-200',
    });
  }
  if (cannon.armorBuffPct >= 20) {
    chips.push({
      key: 'armor',
      label: isEn ? `🛡️ +${cannon.armorBuffPct}% Armor` : `🛡️ +${cannon.armorBuffPct}% Giáp`,
      toneClass: 'border-sky-400/45 bg-sky-950/55 text-sky-200',
    });
  }
  if (cannon.atkBuffPct >= 15) {
    chips.push({
      key: 'atk',
      label: isEn ? `🔥 +${cannon.atkBuffPct}% ATK` : `🔥 +${cannon.atkBuffPct}% Công`,
      toneClass: 'border-rose-400/45 bg-rose-950/55 text-rose-200',
    });
  }
  if (cannon.healMaxHpPct > 0) {
    chips.push({
      key: 'heal',
      label: isEn ? `❤️ +${cannon.healMaxHpPct}% HP` : `❤️ Hồi ${cannon.healMaxHpPct}%`,
      toneClass: 'border-emerald-400/45 bg-emerald-950/55 text-emerald-200',
    });
  }
  if (cannon.speedBuffPct >= 15) {
    chips.push({
      key: 'speed',
      label: isEn ? `💨 +${cannon.speedBuffPct}% SPD` : `💨 +${cannon.speedBuffPct}% Tốc`,
      toneClass: 'border-cyan-400/45 bg-cyan-950/55 text-cyan-200',
    });
  }
  if (cannon.bonusFighterRage >= 45) {
    chips.push({
      key: 'rage',
      label: isEn ? `⚡ +${cannon.bonusFighterRage} Rage` : `⚡ +${cannon.bonusFighterRage} Nộ`,
      toneClass: 'border-amber-400/45 bg-amber-950/55 text-amber-200',
    });
  }
  if (cannon.stunSec >= 0.7) {
    chips.push({
      key: 'stun',
      label: isEn ? `⚡ Stun ${cannon.stunSec}s` : `⚡ Choáng ${cannon.stunSec}s`,
      toneClass: 'border-purple-400/45 bg-purple-950/55 text-purple-200',
    });
  }
  if (cannon.directDamageMaxHpPct > 0 && chips.length < maxItems) {
    chips.push({
      key: 'dmg',
      label: isEn ? `💥 ${cannon.directDamageMaxHpPct}% HP` : `💥 Pháo ${cannon.directDamageMaxHpPct}%`,
      toneClass: 'border-orange-400/45 bg-orange-950/55 text-orange-200',
    });
  }

  return chips.slice(0, maxItems);
}

export function inferSquadmateShipInventory(params: {
  uid: string;
  username: string;
  fighterId?: FighterId;
  bountyElo?: number;
  isBot?: boolean;
  ownedShips?: readonly string[];
  shipLevels?: Readonly<Record<string, number>>;
  equippedShipId?: string | null;
  equippedShipLevel?: number;
  enrichCanonForAi?: boolean;
}): TeamShipMemberInput {
  if (params.ownedShips && params.ownedShips.length > 0 && !params.enrichCanonForAi) {
    return params;
  }

  const owned = new Set<ShipId>([DEFAULT_STARTER_SHIP_ID]);
  const levels: Record<string, number> = {
    [DEFAULT_STARTER_SHIP_ID]: 3,
  };

  if (params.ownedShips) {
    for (const raw of params.ownedShips) {
      if (isValidShipId(raw)) {
        owned.add(raw);
        levels[raw] = clampShipLevel(params.shipLevels?.[raw] ?? 3);
      }
    }
  }

  if (params.equippedShipId && isValidShipId(params.equippedShipId)) {
    owned.add(params.equippedShipId);
    levels[params.equippedShipId] = clampShipLevel(params.equippedShipLevel ?? 4);
  }

  if (params.enrichCanonForAi) {
    const bounty = params.bountyElo ?? 500_000_000;
    const baseLv =
      bounty >= 2_000_000_000 ? 7 : bounty >= 1_000_000_000 ? 6 : bounty >= 300_000_000 ? 5 : 4;

    if (params.fighterId) {
      for (const ship of SHIPS_WEAKEST_TO_STRONGEST) {
        if (ship.synergyFighters.includes(params.fighterId)) {
          owned.add(ship.id);
          levels[ship.id] = Math.max(levels[ship.id] ?? 1, baseLv);
        }
      }
    }

    // Ensure rich tactical role diversity (Poison / Armor / Heal / Heavy Cannon) across squadmates
    let hash = 0;
    for (let i = 0; i < params.uid.length; i += 1) {
      hash = (hash * 31 + params.uid.charCodeAt(i)) >>> 0;
    }
    const tacticalPool: readonly ShipId[] = [
      'ship_polar_tang',
      'ship_moby_dick',
      'ship_red_force',
      'ship_queen_mama_chanter',
      'ship_thousand_sunny',
    ];
    const extraShip = tacticalPool[hash % tacticalPool.length];
    owned.add(extraShip);
    levels[extraShip] = Math.max(levels[extraShip] ?? 1, Math.max(3, baseLv - 1));
  }

  const ownedList = Array.from(owned);
  const strongestOwned =
    ownedList
      .map((id) => SHIPS_CATALOG[id])
      .sort((a, b) => b.powerRankOrder - a.powerRankOrder)[0]?.id ?? DEFAULT_STARTER_SHIP_ID;

  return {
    uid: params.uid,
    username: params.username,
    fighterId: params.fighterId,
    bountyElo: params.bountyElo,
    isBot: params.isBot,
    ownedShips: ownedList,
    shipLevels: levels,
    equippedShipId:
      params.equippedShipId && isValidShipId(params.equippedShipId)
        ? params.equippedShipId
        : strongestOwned,
    equippedShipLevel: levels[strongestOwned] ?? 4,
  };
}

function inferShipIdFromChatText(
  text: string,
  pool: readonly TeamShipCandidateItem[]
): ShipId | null {
  const lower = text.toLowerCase();
  if (lower.includes('naglfar') || lower.includes('elbaf') || lower.includes('sấm') || lower.includes('tê liệt')) {
    return 'ship_naglfar_elbaf';
  }
  if (lower.includes('oro') || lower.includes('roger') || lower.includes('xuyên giáp')) {
    return 'ship_oro_jackson';
  }
  if (lower.includes('sunny') || lower.includes('gaon') || lower.includes('sư tử')) {
    return 'ship_thousand_sunny';
  }
  if (lower.includes('chanter') || lower.includes('big mom') || lower.includes('hút máu') || lower.includes('kẹo')) {
    return 'ship_queen_mama_chanter';
  }
  if (lower.includes('red force') || lower.includes('shanks') || lower.includes('tóc đỏ') || lower.includes('công kích')) {
    return 'ship_red_force';
  }
  if (lower.includes('moby') || lower.includes('râu trắng') || lower.includes('khiên') || lower.includes('siêu giáp') || lower.includes('giáp cứng')) {
    return 'ship_moby_dick';
  }
  if (lower.includes('polar') || lower.includes('law') || lower.includes('ngầm') || lower.includes('độc') || lower.includes('phá giáp')) {
    return 'ship_polar_tang';
  }
  if (lower.includes('merry') || lower.includes('hồi máu') || lower.includes('buff hp')) {
    return 'ship_going_merry';
  }
  if (lower.includes('mạnh nhất') || lower.includes('strongest') || lower.includes('top')) {
    return pool[pool.length - 1]?.shipId ?? null;
  }
  return null;
}

export interface SoloFlagshipSelectorStripProps {
  profile: ClientUserProfile | null;
  activeFighterId?: FighterId;
  isEn?: boolean;
  compact?: boolean;
  columns?: 2 | 4;
  modeContextLabelVi?: string;
  modeContextLabelEn?: string;
  testId?: string;
  openDockTestId?: string;
  onOpenShipDock?: () => void;
  locked?: boolean;
  selectedShipIdOverride?: ShipId | null;
  onSelectShip?: (shipId: ShipId) => void;
}

export const SoloFlagshipSelectorStrip: React.FC<SoloFlagshipSelectorStripProps> = ({
  profile,
  activeFighterId = 'luffy',
  isEn = false,
  compact = false,
  columns = 4,
  modeContextLabelVi,
  modeContextLabelEn,
  testId = 'solo-flagship-selector-strip',
  openDockTestId,
  onOpenShipDock,
  locked = false,
  selectedShipIdOverride,
  onSelectShip,
}) => {
  const shipState = useMemo(() => resolveProfileShipState(profile), [profile]);
  const [selectedShipId, setSelectedShipId] = useState<ShipId>(shipState.equippedShipId);
  const [scope, setScope] = useState<'OWNED' | 'ALL'>('OWNED');
  const [equipNotice, setEquipNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setSelectedShipId(shipState.equippedShipId);
  }, [shipState.equippedShipId]);

  useEffect(() => {
    const handleShipEquipped = (ev: Event) => {
      const detail = (ev as CustomEvent<{ shipId?: string }>).detail;
      if (detail?.shipId && isValidShipId(detail.shipId)) {
        setSelectedShipId(detail.shipId);
      }
    };
    window.addEventListener('gld:ship-equipped', handleShipEquipped);
    return () => {
      window.removeEventListener('gld:ship-equipped', handleShipEquipped);
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const effectiveSelectedShipId: ShipId =
    selectedShipIdOverride && isValidShipId(selectedShipIdOverride)
      ? selectedShipIdOverride
      : selectedShipId;

  const ownedSet = useMemo(() => new Set<ShipId>(shipState.ownedShips), [shipState.ownedShips]);

  const ownedShipsSorted: readonly ShipCatalogEntry[] = useMemo(
    () => SHIPS_WEAKEST_TO_STRONGEST.filter((s) => ownedSet.has(s.id)),
    [ownedSet]
  );

  const displayedShips: readonly ShipCatalogEntry[] =
    scope === 'OWNED' ? ownedShipsSorted : SHIPS_WEAKEST_TO_STRONGEST;

  const activeEntry =
    SHIPS_CATALOG[effectiveSelectedShipId] ?? SHIPS_CATALOG[DEFAULT_STARTER_SHIP_ID];
  const activeLevel = shipState.shipLevels[activeEntry.id] ?? 1;
  const activeBonuses = useMemo(
    () => computeShipCombatBonuses(activeEntry.id, activeLevel, activeFighterId),
    [activeEntry.id, activeFighterId, activeLevel]
  );
  const activeAtkPct = Number(((activeBonuses.atkMultiplier - 1) * 100).toFixed(1));
  const activeHpPct = Number(((activeBonuses.hpMultiplier - 1) * 100).toFixed(1));
  const activeRoleMeta = getShipCannonRoleMeta(
    activeEntry.activeCannon.archetype,
    activeEntry.activeCannon.roleBadgeVi,
    isEn
  );
  const ActiveRoleIcon = activeRoleMeta.Icon;

  const triggerOpenDock = () => {
    if (onOpenShipDock) {
      onOpenShipDock();
    } else {
      window.dispatchEvent(new CustomEvent('gld:open-ship-dock'));
    }
  };

  const handleSelectOwnedShip = (ship: ShipCatalogEntry) => {
    if (locked) return;
    if (!ownedSet.has(ship.id)) {
      triggerOpenDock();
      return;
    }
    const lv = shipState.shipLevels[ship.id] ?? 1;
    setSelectedShipId(ship.id);
    onSelectShip?.(ship.id);

    if (!onSelectShip) {
      const bridge = liveOpsClient as unknown as LiveOpsShipRoomBridge;
      if (typeof bridge.equipShip === 'function') {
        void bridge.equipShip(ship.id).catch(() => {
          // Keep optimistic selection smoothly in offline / guest session
        });
      }
    }

    window.dispatchEvent(
      new CustomEvent('gld:ship-equipped', {
        detail: { shipId: ship.id, level: lv },
      })
    );

    const msg = isEn
      ? `Equipped #${ship.powerRankOrder} ${ship.name} (Lv.${lv}) — Fires ${ship.activeCannon.cannonName} at 100% Ship Rage!`
      : `Đã chọn Kỳ Hạm #${ship.powerRankOrder} ${ship.name} (Lv.${lv}) — Đủ 100% Nộ Chiến Hạm tự động khai hỏa ${ship.activeCannon.cannonName}!`;
    setEquipNotice(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setEquipNotice(null);
      noticeTimerRef.current = null;
    }, 3200);
  };

  return (
    <div
      data-testid={testId}
      className={`rounded-2xl border border-amber-400/40 bg-[#081022] ${
        compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3'
      }`}
    >
      {/* Header Row: Title + Owned/All Toggle + Open 3D Ship Dockyard Button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex flex-wrap items-center gap-2">
          <h3 className="font-display text-sm sm:text-base font-black uppercase tracking-wide text-white flex items-center gap-1.5">
            <Anchor className="w-4 h-4 text-amber-300 shrink-0" />
            <span>
              {isEn
                ? 'Select Battle Flagship (#1 → #8)'
                : 'Chọn Kỳ Hạm Xuất Chiến (#1 → #8)'}
            </span>
          </h3>
          {(modeContextLabelVi || modeContextLabelEn) && (
            <span className="rounded-full border border-cyan-400/45 bg-cyan-500/15 px-2.5 py-0.5 text-[10px] font-bold text-cyan-200">
              {isEn ? modeContextLabelEn ?? modeContextLabelVi : modeContextLabelVi}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 max-w-full shrink-0">
          <div className="inline-flex items-center rounded-xl border border-slate-700 bg-[#050914] p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setScope('OWNED')}
              className={`rounded-lg px-2.5 py-1 transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                scope === 'OWNED'
                  ? 'bg-amber-400 text-stone-950 font-black'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {isEn
                ? `Owned (${ownedShipsSorted.length})`
                : `Sở Hữu (${ownedShipsSorted.length})`}
            </button>
            <button
              type="button"
              onClick={() => setScope('ALL')}
              className={`rounded-lg px-2.5 py-1 transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                scope === 'ALL'
                  ? 'bg-amber-400 text-stone-950 font-black'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {isEn ? 'All #1 → #8' : 'Tất Cả (8)'}
            </button>
          </div>

          <button
            type="button"
            data-testid={openDockTestId ?? `${testId}-open-dock-btn`}
            onClick={triggerOpenDock}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/75 bg-amber-400/20 hover:bg-amber-400 hover:text-stone-950 px-3 py-1.5 text-xs font-black text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Wrench className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? '3D Ship Dockyard' : 'Xưởng Thuyền 3D'}</span>
          </button>
        </div>
      </div>

      {/* Visual Active Flagship Showcase Bar with Framed Ship Artwork + Compact Iconic Buff Chips */}
      <div
        title={`${activeEntry.activeCannon.cannonName}: ${activeEntry.activeCannon.shortSummary}`}
        className="rounded-xl border border-amber-400/45 bg-[#0b152c] p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative w-24 h-14 sm:w-28 sm:h-16 rounded-xl overflow-hidden border border-amber-300/70 bg-slate-950 shrink-0 shadow-lg">
            <img
              src={resolveShipArtworkPath(activeEntry)}
              alt={activeEntry.name}
              className="w-full h-full object-cover"
            />
            <span className="absolute top-1 left-1 rounded bg-slate-950/90 border border-amber-300/60 px-1.5 py-0.5 font-mono text-[9px] font-black text-amber-300">
              #{activeEntry.powerRankOrder}
            </span>
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-display text-sm sm:text-base font-black text-white truncate">
                {activeEntry.name}
              </span>
              <span
                className={`rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-black leading-none ${
                  SHIP_TIER_PILL_CLASSES[activeEntry.tier]
                }`}
              >
                {activeEntry.tier}
              </span>
              <span className="font-mono text-[11px] font-black text-cyan-200 tabular-nums">
                Lv.{activeLevel}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9.5px] font-black uppercase tracking-wide shrink-0 ${activeRoleMeta.pillClass}`}
              >
                <ActiveRoleIcon className="w-2.5 h-2.5 shrink-0" />
                <span>{activeRoleMeta.shortRoleLabel}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <span className="rounded-md border border-amber-400/35 bg-amber-950/55 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-200">
                +{activeAtkPct}% {isEn ? 'ATK' : 'Công'} · +{activeHpPct}% HP
              </span>
              {buildCompactShipBuffChips(activeEntry.activeCannon, isEn, 3).map((chip) => (
                <span
                  key={chip.key}
                  className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap ${chip.toneClass}`}
                >
                  {chip.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {equipNotice && (
        <div className="rounded-xl border border-emerald-400/55 bg-emerald-950/55 px-3 py-1.5 text-[11px] font-bold text-emerald-200 flex items-center gap-1.5">
          <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
          <span className="truncate">{equipNotice}</span>
        </div>
      )}

      {/* Visual Ship Gallery Grid: Weakest (#1 Going Merry) -> Strongest (#8 Naglfar Elbaf) */}
      <div
        className={`grid gap-2.5 ${
          columns === 2
            ? 'grid-cols-2'
            : 'grid-cols-2 lg:grid-cols-4'
        } max-h-[340px] overflow-y-auto pr-1`}
      >
        {displayedShips.map((ship) => {
          const isOwned = ownedSet.has(ship.id);
          const isEquipped = effectiveSelectedShipId === ship.id;
          const lv = shipState.shipLevels[ship.id] ?? 1;
          const bonuses = computeShipCombatBonuses(ship.id, lv, activeFighterId);
          const roleMeta = getShipCannonRoleMeta(
            ship.activeCannon.archetype,
            ship.activeCannon.roleBadgeVi,
            isEn
          );
          const RoleIcon = roleMeta.Icon;

          return (
            <button
              key={ship.id}
              type="button"
              disabled={locked}
              data-testid={`solo-ship-option-${ship.id}`}
              title={`${ship.name} (${ship.tier} · Lv.${lv}) — ${ship.activeCannon.cannonName}: ${ship.activeCannon.shortSummary}`}
              onClick={() => handleSelectOwnedShip(ship)}
              className={`group text-left rounded-xl border overflow-hidden flex flex-col justify-between transition-all ${
                locked ? 'cursor-default' : 'cursor-pointer'
              } ${
                isEquipped
                  ? 'border-amber-300 bg-[#12203d] ring-1 ring-amber-300/60 shadow-[0_8px_22px_rgba(251,191,36,0.2)]'
                  : isOwned
                    ? 'border-slate-700/90 bg-[#0b1326] hover:border-amber-400/70 hover:bg-[#101b34]'
                    : 'border-slate-800/90 bg-[#070c18] opacity-75 hover:opacity-95 hover:border-slate-600'
              }`}
            >
              {/* Full-Bleed Visual Ship Artwork (aspect-[16/10]) */}
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-950">
                <img
                  src={resolveShipArtworkPath(ship)}
                  alt={ship.name}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050914] via-[#050914]/25 to-black/35" />

                {/* Top-Left: #Rank + Tier + Lv | Top-Right: Status / CP */}
                <div className="absolute inset-x-1.5 top-1.5 flex items-center justify-between gap-1">
                  <div className="inline-flex items-center gap-1 min-w-0">
                    <span className="rounded bg-slate-950/92 border border-white/20 px-1.5 py-0.5 font-mono text-[9.5px] font-black text-amber-300 tabular-nums shadow">
                      #{ship.powerRankOrder}
                    </span>
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-black leading-none bg-[#070b15]/92 ${
                        SHIP_TIER_PILL_CLASSES[ship.tier]
                      }`}
                    >
                      {ship.tier}
                    </span>
                    <span className="rounded bg-slate-950/85 border border-cyan-400/35 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-cyan-200 tabular-nums">
                      Lv.{lv}
                    </span>
                  </div>

                  {isEquipped ? (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-400 border border-emerald-100 px-2 py-0.5 text-[9px] font-black text-slate-950 shrink-0 shadow">
                      <Check className="w-2.5 h-2.5" />
                      {locked
                        ? isEn
                          ? 'LOCKED'
                          : 'CHỐT'
                        : isEn
                          ? 'ACTIVE'
                          : 'ĐANG DÙNG'}
                    </span>
                  ) : !isOwned ? (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-slate-950/92 border border-slate-600 px-1.5 py-0.5 text-[9px] font-bold text-slate-300 shrink-0">
                      <Lock className="w-2.5 h-2.5" />
                      {isEn ? 'LOCK' : 'KHÓA'}
                    </span>
                  ) : (
                    <span className="rounded bg-slate-950/88 border border-white/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-amber-200 tabular-nums shrink-0">
                      {bonuses.combatPowerScore.toLocaleString('en-US')}
                    </span>
                  )}
                </div>

                {/* Bottom Scrim Overlay: Bold Ship Name + Compact Skill Tag */}
                <div className="absolute inset-x-2 bottom-1.5 space-y-1">
                  <div className="font-display text-sm font-black text-white truncate drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                    {ship.name}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[8.5px] font-black uppercase tracking-wide max-w-full bg-[#070b15]/92 ${roleMeta.pillClass}`}
                  >
                    <RoleIcon className="w-2.5 h-2.5 shrink-0" />
                    <span className="truncate">{roleMeta.shortRoleLabel}</span>
                  </span>
                </div>
              </div>

              {/* Ultra-Compact Visual Footer Bar */}
              <div className="px-2 py-1.5 border-t border-white/10 bg-[#081020] flex items-center justify-between gap-1 text-[10px] font-bold">
                <span
                  className={`truncate ${
                    isEquipped ? 'text-emerald-300' : isOwned ? 'text-amber-300' : 'text-cyan-300'
                  }`}
                >
                  {isEquipped
                    ? locked
                      ? isEn
                        ? 'Locked In'
                        : 'Đã Chốt'
                      : isEn
                        ? 'Flagship Ready'
                        : 'Sẵn Sàng'
                    : isOwned
                      ? isEn
                        ? 'Select Ship'
                        : 'Bấm Chọn'
                      : isEn
                        ? '3D Dockyard →'
                        : 'Mở Xưởng 3D →'}
                </span>
                <span className="font-mono text-[9.5px] text-slate-400 tabular-nums shrink-0">
                  {ship.activeCannon.salvoCount}× 💥
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

const offlineChatter = new BotChatter();

interface OptimisticShipChatItem extends RoomShipChatMessage {
  isOptimistic?: boolean;
}

export interface TeamShipVotingCouncilPanelProps {
  contextKey: string;
  teamSizeLabel: '2vs2' | '3P' | '5vs5';
  isEn?: boolean;
  profile: ClientUserProfile | null;
  members: readonly TeamShipMemberInput[];
  roomShipState?: ExtendedShipRoomFields | null;
  simulateAiSquadmates?: boolean;
  compact?: boolean;
  testId?: string;
  openDockTestId?: string;
  onOpenShipDock?: () => void;
  locked?: boolean;
  selectedShipIdOverride?: ShipId | null;
  onSelectShip?: (shipId: ShipId) => void;
  onVoteShip?: (shipId: ShipId) => void;
  onSendShipChat?: (message: string) => void;
  externalVotes?: Record<string, string>;
  externalChat?: RoomShipChatMessage[];
}

export const TeamShipVotingCouncilPanel: React.FC<TeamShipVotingCouncilPanelProps> = ({
  contextKey,
  teamSizeLabel,
  isEn = false,
  profile,
  members,
  roomShipState,
  simulateAiSquadmates = false,
  compact = false,
  testId = 'team-ship-voting-council',
  openDockTestId,
  onOpenShipDock,
  locked = false,
  selectedShipIdOverride,
  onSelectShip,
  onVoteShip,
  onSendShipChat,
  externalVotes,
  externalChat,
}) => {
  const myUid = profile?.uid ?? members[0]?.uid ?? 'local_captain';
  const myUsername = profile?.username ?? members[0]?.username ?? (isEn ? 'Captain (You)' : 'Thuyền Trưởng (Bạn)');

  const pool = useMemo(() => buildSortedTeamShipPool(members), [members]);

  // Listen for live WS updates in case server broadcasts ship vote/chat packets directly
  const [wsShipOverlay, setWsShipOverlay] = useState<ExtendedShipRoomFields | null>(null);
  useEffect(() => {
    setWsShipOverlay(null);
  }, [contextKey]);

  useEffect(() => {
    const bridge = liveOpsClient as unknown as LiveOpsShipRoomBridge;
    if (typeof bridge.onServerPacket !== 'function') return;
    const unsub = bridge.onServerPacket((raw) => {
      if (!raw || typeof raw !== 'object') return;
      const pkt = raw as Record<string, unknown>;
      const hasVotes = pkt.shipVotes && typeof pkt.shipVotes === 'object';
      const hasChat = Array.isArray(pkt.shipChatMessages);
      const hasSingleChat = pkt.message && typeof pkt.message === 'object' && String(pkt.type ?? '').includes('ship_chat');
      const hasSelected = typeof pkt.selectedTeamShipId === 'string';
      if (!hasVotes && !hasChat && !hasSingleChat && !hasSelected) return;

      setWsShipOverlay((prev) => {
        const nextVotes = hasVotes
          ? (pkt.shipVotes as Record<string, string>)
          : prev?.shipVotes;
        const nextSelectedId = hasSelected
          ? String(pkt.selectedTeamShipId)
          : prev?.selectedTeamShipId;
        const nextSelectedLv =
          typeof pkt.selectedTeamShipLevel === 'number'
            ? pkt.selectedTeamShipLevel
            : prev?.selectedTeamShipLevel;
        let nextChat = prev?.shipChatMessages;
        if (hasChat) {
          nextChat = pkt.shipChatMessages as RoomShipChatMessage[];
        } else if (hasSingleChat) {
          const msg = pkt.message as RoomShipChatMessage;
          const existing = prev?.shipChatMessages ?? [];
          if (!existing.some((m) => m.id === msg.id)) {
            nextChat = [...existing, msg];
          }
        }
        return {
          shipVotes: nextVotes,
          selectedTeamShipId: nextSelectedId,
          selectedTeamShipLevel: nextSelectedLv,
          shipChatMessages: nextChat,
        };
      });
    });
    return () => unsub();
  }, []);

  const [localMyVote, setLocalMyVote] = useState<ShipId | null>(null);
  const [aiVotes, setAiVotes] = useState<Record<string, ShipId>>({});
  const [localChatItems, setLocalChatItems] = useState<OptimisticShipChatItem[]>([]);
  const [chatInput, setChatInput] = useState('');
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const replyTimersRef = useRef<number[]>([]);
  /** Without a room on the server the team mates' lines are made here. */
  const offlineChat = Boolean(onSendShipChat);
  const botMemory = useRef(createBotChat(0));

  // Seed realistic initial AI votes & opening tactical council remarks when playing with AI/standby allies
  useEffect(() => {
    for (const id of replyTimersRef.current) {
      window.clearTimeout(id);
    }
    replyTimersRef.current = [];
    setLocalMyVote(null);

    if (!simulateAiSquadmates || pool.length === 0) {
      setAiVotes({});
      setLocalChatItems([]);
      return;
    }

    const aiMembers = members.filter((m) => m.uid !== myUid && m.isBot !== false);
    const nextAiVotes: Record<string, ShipId> = {};
    const seededChat: OptimisticShipChatItem[] = [];
    const strongest = pool[pool.length - 1];
    const tacticalPick =
      pool.find((p) => p.shipId === 'ship_polar_tang' || p.shipId === 'ship_moby_dick') ??
      strongest;

    aiMembers.forEach((ally, idx) => {
      const pick = idx === 0 ? strongest : tacticalPick;
      if (pick) {
        nextAiVotes[ally.uid] = pick.shipId;
      }
    });

    if (offlineChat && aiMembers[0] && strongest) {
      const line = shipPitch(aiMembers[0].uid, SHIPS_CATALOG[strongest.shipId].name);
      seededChat.push({
        id: `seed_${contextKey}_1`,
        senderUid: aiMembers[0].uid,
        senderName: aiMembers[0].username,
        ...line,
        suggestedShipId: strongest.shipId,
        createdAtMs: Date.now() - 2000,
      });
    }
    botMemory.current = createBotChat(Date.now());

    setAiVotes(nextAiVotes);
    setLocalChatItems(seededChat);

    return () => {
      for (const id of replyTimersRef.current) {
        window.clearTimeout(id);
      }
      replyTimersRef.current = [];
    };
  }, [contextKey, members, myUid, offlineChat, pool, simulateAiSquadmates]);

  const serverVotes = wsShipOverlay?.shipVotes ?? roomShipState?.shipVotes ?? {};
  const serverSelectedShipId =
    wsShipOverlay?.selectedTeamShipId ?? roomShipState?.selectedTeamShipId ?? null;

  // Effective votes map across all team members
  const effectiveVotes: Record<string, ShipId> = useMemo(() => {
    const merged: Record<string, ShipId> = {};
    for (const [uid, sid] of Object.entries(aiVotes)) {
      if (isValidShipId(sid) && pool.some((p) => p.shipId === sid)) {
        merged[uid] = sid;
      }
    }
    for (const [uid, sid] of Object.entries(serverVotes)) {
      if (isValidShipId(sid)) {
        merged[uid] = sid;
      }
    }
    if (externalVotes) {
      for (const [uid, sid] of Object.entries(externalVotes)) {
        if (isValidShipId(sid)) {
          merged[uid] = sid;
        }
      }
    }
    if (selectedShipIdOverride && isValidShipId(selectedShipIdOverride)) {
      merged[myUid] = selectedShipIdOverride;
    } else if (localMyVote && isValidShipId(localMyVote)) {
      merged[myUid] = localMyVote;
    } else if (!merged[myUid] && pool.length > 0) {
      // Default player vote to their own equipped ship if in pool, else strongest
      const myMember = members.find((m) => m.uid === myUid);
      const pref =
        myMember?.equippedShipId && isValidShipId(myMember.equippedShipId)
          ? pool.find((p) => p.shipId === myMember.equippedShipId)
          : null;
      merged[myUid] = (pref ?? pool[pool.length - 1]).shipId;
    }
    return merged;
  }, [
    aiVotes,
    externalVotes,
    localMyVote,
    members,
    myUid,
    pool,
    selectedShipIdOverride,
    serverVotes,
  ]);

  const memberNameByUid = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of members) {
      map.set(m.uid, m.username);
    }
    map.set(myUid, myUsername);
    return map;
  }, [members, myUid, myUsername]);

  const totalTeamVoters = Math.max(
    teamSizeLabel === '5vs5' ? 5 : teamSizeLabel === '3P' ? 3 : 2,
    members.length
  );

  // Tally votes per ship candidate
  const voteBreakdownByShip = useMemo(() => {
    const map = new Map<ShipId, Array<{ uid: string; name: string; isMe: boolean }>>();
    for (const item of pool) {
      map.set(item.shipId, []);
    }
    for (const [voterUid, shipId] of Object.entries(effectiveVotes)) {
      const list = map.get(shipId);
      if (!list) continue;
      const isMe = voterUid === myUid;
      const rawName = memberNameByUid.get(voterUid) ?? (isEn ? 'Teammate' : 'Đồng Đội');
      list.push({
        uid: voterUid,
        name: isMe ? (isEn ? `${rawName} (You)` : 'Bạn') : rawName.replace(/\s*\(Dự Kiến\)|\s*\(Standby\)/gi, ''),
        isMe,
      });
    }
    return map;
  }, [effectiveVotes, isEn, memberNameByUid, myUid, pool]);

  // Determine Winning / Leading Team Flagship
  const winningCandidate: TeamShipCandidateItem = useMemo(() => {
    const fallback = pool[pool.length - 1] ?? {
      candidateKey: `${DEFAULT_STARTER_SHIP_ID}:lv1`,
      shipId: DEFAULT_STARTER_SHIP_ID,
      level: 1,
      ownerUid: myUid,
      ownerName: myUsername,
      powerRankOrder: 1,
      combatPowerScore: 1500,
    };
    if (pool.length === 0) return fallback;

    let best = pool[0];
    let bestVotes = (voteBreakdownByShip.get(best.shipId) ?? []).length;

    for (const cand of pool) {
      const vCount = (voteBreakdownByShip.get(cand.shipId) ?? []).length;
      if (vCount > bestVotes) {
        best = cand;
        bestVotes = vCount;
      } else if (vCount === bestVotes) {
        if (serverSelectedShipId && cand.shipId === serverSelectedShipId && localMyVote === null) {
          best = cand;
        } else if (
          cand.powerRankOrder > best.powerRankOrder ||
          (cand.powerRankOrder === best.powerRankOrder &&
            cand.combatPowerScore >= best.combatPowerScore)
        ) {
          best = cand;
        }
      }
    }
    return best;
  }, [localMyVote, myUid, myUsername, pool, serverSelectedShipId, voteBreakdownByShip]);

  // Sync winning flagship across the client engine via CustomEvent('gld:team-ship-selected')
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('gld:team-ship-selected', {
        detail: {
          shipId: winningCandidate.shipId,
          level: winningCandidate.level,
        },
      })
    );
  }, [winningCandidate.level, winningCandidate.shipId]);

  const scheduleAiTeammateSupport = useCallback(
    (targetShipId: ShipId, triggerKind: 'VOTE' | 'CHAT') => {
      if (!simulateAiSquadmates) return;
      const aiMembers = members.filter((m) => m.uid !== myUid && m.isBot !== false);
      if (aiMembers.length === 0) return;

      const responder = aiMembers[0];
      const shipEntry = SHIPS_CATALOG[targetShipId];
      if (!shipEntry) return;
      const candInPool = pool.find((p) => p.shipId === targetShipId);
      const timerId = window.setTimeout(() => {
        if (candInPool) {
          setAiVotes((prev) => ({
            ...prev,
            [responder.uid]: candInPool.shipId,
          }));
        }
        if (!offlineChat || triggerKind === 'CHAT') return;
        const line = candInPool
          ? { text: `ok chốt ${shipEntry.name}`, textEn: `ok, ${shipEntry.name} it is` }
          : { text: `đội mình chưa ai có ${shipEntry.name} đâu`, textEn: `nobody here owns ${shipEntry.name} yet` };
        setLocalChatItems((prev) => [
          ...prev,
          {
            id: `ai_reply_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            senderUid: responder.uid,
            senderName: responder.username.replace(/\s*\(Dự Kiến\)|\s*\(Standby\)/gi, ''),
            ...line,
            suggestedShipId: candInPool ? candInPool.shipId : pool[pool.length - 1]?.shipId ?? null,
            createdAtMs: Date.now(),
          },
        ]);
      }, 520);

      replyTimersRef.current.push(timerId);
    },
    [members, myUid, offlineChat, pool, simulateAiSquadmates]
  );

  /** Offline: a team mate reads the message and types back. */
  const answerOffline = (text: string) => {
    const mates = members.filter((m) => m.uid !== myUid && m.isBot !== false);
    if (!simulateAiSquadmates || mates.length === 0) return;
    const memory = botMemory.current;
    const known = memory.pending.length;
    offlineChatter.answer(memory, mates.map((m) => ({ uid: m.uid })), text, Date.now());
    for (const line of memory.pending.slice(known)) {
      replyTimersRef.current.push(
        window.setTimeout(() => {
          memory.pending = memory.pending.filter((p) => p !== line);
          const who = mates.find((m) => m.uid === line.uid);
          if (!who) return;
          setLocalChatItems((prev) => [
            ...prev,
            { id: `ai_line_${line.dueAtMs}_${line.uid}`, senderUid: who.uid, senderName: who.username, text: line.text, textEn: line.textEn, suggestedShipId: null, createdAtMs: Date.now() },
          ]);
        }, Math.max(0, line.dueAtMs - Date.now()))
      );
    }
  };

  const handleCastVote = (shipId: ShipId) => {
    if (locked) return;
    setLocalMyVote(shipId);
    onSelectShip?.(shipId);
    if (onVoteShip) {
      onVoteShip(shipId);
    } else {
      const bridge = liveOpsClient as unknown as LiveOpsShipRoomBridge;
      if (typeof bridge.voteRoomShip === 'function') {
        try {
          const out = bridge.voteRoomShip(shipId);
          if (out && typeof (out as Promise<unknown>).catch === 'function') {
            void (out as Promise<unknown>).catch(() => {});
          }
        } catch {
          // Safe fallback when offline
        }
      }
    }
    scheduleAiTeammateSupport(shipId, 'VOTE');
  };

  const handlePostDiscussion = (rawText: string, explicitShipId?: ShipId | null) => {
    if (locked) return;
    const clean = rawText.trim();
    if (!clean) return;
    const suggested =
      explicitShipId && isValidShipId(explicitShipId)
        ? explicitShipId
        : inferShipIdFromChatText(clean, pool);

    if (!(onSendShipChat && externalChat)) {
      const now = Date.now();
      setLocalChatItems((prev) => [
        ...prev,
        {
          id: `local_${now}_${Math.random().toString(36).slice(2, 6)}`,
          senderUid: myUid,
          senderName: myUsername,
          text: clean,
          suggestedShipId: suggested,
          createdAtMs: now,
          isOptimistic: true,
        },
      ]);
    }

    if (suggested && pool.some((p) => p.shipId === suggested)) {
      setLocalMyVote(suggested);
      onSelectShip?.(suggested);
    }

    if (onSendShipChat) {
      onSendShipChat(clean);
      if (suggested && pool.some((p) => p.shipId === suggested)) {
        onVoteShip?.(suggested);
      }
    } else {
      const bridge = liveOpsClient as unknown as LiveOpsShipRoomBridge;
      if (typeof bridge.sendRoomShipChat === 'function') {
        try {
          const out = bridge.sendRoomShipChat(clean, suggested ?? null);
          if (out && typeof (out as Promise<unknown>).catch === 'function') {
            void (out as Promise<unknown>).catch(() => {});
          }
        } catch {
          // Safe local fallback
        }
      }
      if (suggested && pool.some((p) => p.shipId === suggested) && typeof bridge.voteRoomShip === 'function') {
        try {
          const out = bridge.voteRoomShip(suggested);
          if (out && typeof (out as Promise<unknown>).catch === 'function') {
            void (out as Promise<unknown>).catch(() => {});
          }
        } catch {
          // Safe local fallback
        }
      }
    }

    if (suggested) {
      scheduleAiTeammateSupport(suggested, 'CHAT');
    }
    if (offlineChat) answerOffline(clean);
  };

  const serverMessages =
    wsShipOverlay?.shipChatMessages ?? roomShipState?.shipChatMessages ?? [];

  const mergedMessages: RoomShipChatMessage[] = useMemo(() => {
    const baseServerAndExternal = [...serverMessages];
    if (externalChat) {
      for (const extMsg of externalChat) {
        if (!baseServerAndExternal.some((m) => m.id === extMsg.id)) {
          baseServerAndExternal.push(extMsg);
        }
      }
    }
    const dedupedOptimistic = localChatItems.filter((loc) => {
      if (!loc.isOptimistic) return true;
      return !baseServerAndExternal.some(
        (srv) =>
          srv.senderUid === loc.senderUid &&
          srv.text === loc.text &&
          Math.abs(srv.createdAtMs - loc.createdAtMs) < 12_000
      );
    });
    return [...baseServerAndExternal, ...dedupedOptimistic].sort(
      (a, b) => a.createdAtMs - b.createdAtMs
    );
  }, [externalChat, localChatItems, serverMessages]);

  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [mergedMessages.length]);

  const strongestInPool = pool[pool.length - 1] ?? winningCandidate;
  const healPickId: ShipId = pool.some((p) => p.shipId === 'ship_queen_mama_chanter')
    ? 'ship_queen_mama_chanter'
    : 'ship_going_merry';

  const tacticalQuickPills: ReadonlyArray<{
    id: string;
    labelVi: string;
    labelEn: string;
    shipId: ShipId;
  }> = [
    {
      id: 'strongest',
      labelVi: 'Đề xuất bầu thuyền mạnh nhất!',
      labelEn: 'Vote strongest flagship!',
      shipId: strongestInPool.shipId,
    },
    {
      id: 'poison',
      labelVi: 'Cần Polar Tang bắn độc phá giáp!',
      labelEn: 'Pick Polar Tang for poison & armor break!',
      shipId: 'ship_polar_tang',
    },
    {
      id: 'shield',
      labelVi: 'Chọn Moby Dick lấy khiên giáp cứng!',
      labelEn: 'Vote Moby Dick for 38% armor shield!',
      shipId: 'ship_moby_dick',
    },
    {
      id: 'heal',
      labelVi: 'Lấy Going Merry / Chanter hồi máu!',
      labelEn: 'Pick Going Merry / Chanter for HP sustain!',
      shipId: healPickId,
    },
  ];

  const winEntry = SHIPS_CATALOG[winningCandidate.shipId];
  const winRoleMeta = getShipCannonRoleMeta(
    winEntry.activeCannon.archetype,
    winEntry.activeCannon.roleBadgeVi,
    isEn
  );
  const WinRoleIcon = winRoleMeta.Icon;
  const winVoters = voteBreakdownByShip.get(winningCandidate.shipId) ?? [];
  const myActiveVote = effectiveVotes[myUid] ?? winningCandidate.shipId;

  return (
    <div
      data-testid={testId}
      className={`rounded-2xl border border-amber-400/45 bg-[#081022] ${
        compact ? 'p-3 space-y-3' : 'p-4 space-y-3.5'
      }`}
    >
      {/* Council Header + Open 3D Dockyard CTA */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="min-w-0 flex flex-wrap items-center gap-2">
          <h3 className="font-display text-sm sm:text-base font-black uppercase tracking-wide text-white flex items-center gap-1.5">
            <Users className="w-4 h-4 text-amber-300 shrink-0" />
            <span>
              {isEn
                ? `Squad Flagship Council (${teamSizeLabel})`
                : `Hội Đồng Bầu Chọn Chiến Hạm Đội (${teamSizeLabel})`}
            </span>
          </h3>
          <span className="rounded-full border border-cyan-400/50 bg-cyan-500/15 px-2.5 py-0.5 font-mono text-[10px] font-black text-cyan-200 tabular-nums">
            {isEn
              ? `${pool.length} Ships · #1 → #8`
              : `${pool.length} Thuyền · #1 → #8`}
          </span>
        </div>

        <button
          type="button"
          data-testid={openDockTestId ?? `${testId}-open-dock-btn`}
          onClick={() => {
            if (onOpenShipDock) {
              onOpenShipDock();
            } else {
              window.dispatchEvent(new CustomEvent('gld:open-ship-dock'));
            }
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/75 bg-amber-400/20 hover:bg-amber-400 hover:text-stone-950 px-3 py-1.5 text-xs font-black text-amber-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Wrench className="w-3.5 h-3.5 shrink-0" />
          <span>{isEn ? '3D Ship Dockyard' : 'Mở Xưởng Đóng Thuyền 3D'}</span>
        </button>
      </div>

      {/* Prominent Visual Leading Team Flagship Banner (with Framed Ship Artwork Thumbnail + Compact Iconic Buff Chips) */}
      <div
        data-testid={`${testId}-leading-ship`}
        title={`${winEntry.activeCannon.cannonName}: ${winEntry.activeCannon.shortSummary}`}
        className="rounded-xl border border-amber-300/80 bg-[#101d38] p-2.5 sm:p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[0_8px_24px_rgba(251,191,36,0.16)]"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {/* Framed Ship Artwork Thumbnail */}
          <div className="relative w-28 h-20 sm:w-36 sm:h-24 rounded-xl overflow-hidden border-2 border-amber-300/80 bg-slate-950 shrink-0 shadow-[0_6px_18px_rgba(0,0,0,0.65)]">
            <img
              src={resolveShipArtworkPath(winEntry)}
              alt={winEntry.name}
              className="w-full h-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/25" />
            <span className="absolute top-1 left-1 rounded bg-slate-950/92 border border-amber-300/70 px-1.5 py-0.5 font-mono text-[10px] font-black text-amber-300 tabular-nums shadow">
              #{winEntry.powerRankOrder}
            </span>
            <span
              className={`absolute bottom-1 right-1 rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-black leading-none bg-[#070b15]/92 ${
                SHIP_TIER_PILL_CLASSES[winEntry.tier]
              }`}
            >
              {winEntry.tier}
            </span>
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[9.5px] font-black uppercase tracking-wider text-stone-950">
                <Crown className="w-2.5 h-2.5 shrink-0" />
                <span>{isEn ? 'LEADING FLAGSHIP' : 'DẪN ĐẦU PHIẾU BẦU'}</span>
              </span>
              <span className="font-mono text-xs font-black text-cyan-200 tabular-nums">
                Lv.{winningCandidate.level}
              </span>
              <span className="text-[11px] font-semibold text-slate-300 truncate">
                · {winningCandidate.ownerName}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-base sm:text-lg font-black text-white leading-none">
                {winEntry.name}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9.5px] font-black uppercase tracking-wide ${winRoleMeta.pillClass}`}
              >
                <WinRoleIcon className="w-2.5 h-2.5 shrink-0" />
                <span>{winRoleMeta.shortRoleLabel}</span>
              </span>
            </div>

            {/* Compact 1-line Iconic Buff Chips (Zero Prose Wall!) */}
            <div className="flex flex-wrap items-center gap-1">
              {buildCompactShipBuffChips(winEntry.activeCannon, isEn, 4).map((chip) => (
                <span
                  key={chip.key}
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${chip.toneClass}`}
                >
                  {chip.label}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 shrink-0 border-t sm:border-t-0 border-white/10 pt-2 sm:pt-0">
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/65 bg-emerald-500/20 px-3 py-1.5 font-mono text-xs font-black text-emerald-200 tabular-nums">
            <ThumbsUp className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            <span>
              {isEn
                ? `${winVoters.length}/${totalTeamVoters} Votes`
                : `${winVoters.length}/${totalTeamVoters} Phiếu`}
            </span>
          </div>
          <span className="font-mono text-[11px] font-bold text-amber-300 tabular-nums">
            {winningCandidate.combatPowerScore.toLocaleString('en-US')}{' '}
            {isEn ? 'CP' : 'Lực Chiến'}
          </span>
        </div>
      </div>

      {/* Main 2-Column Council Split: Left 7 Cols Visual Ship Gallery Grid | Right 5 Cols Live Team Discussion Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 min-w-0">
        {/* Left 7 Cols: Visual Ship Gallery Cards Ordered Weakest (#1) -> Strongest (#8) */}
        <div className="lg:col-span-7 min-w-0 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-cyan-200">
            <span className="uppercase tracking-wider flex items-center gap-1.5">
              <Anchor className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>
                {isEn ? 'Squad Ships (#1 → #8)' : 'Danh Sách Thuyền (#1 → #8)'}
              </span>
            </span>
            <span className="text-slate-400 text-[10px]">
              {isEn ? 'Click ship to vote' : 'Chạm ảnh thuyền để bầu'}
            </span>
          </div>

          <div
            data-testid={`${testId}-ship-list`}
            className={`grid grid-cols-2 gap-2.5 overflow-y-auto pr-1 ${
              compact ? 'max-h-[300px]' : 'max-h-[370px]'
            }`}
          >
            {pool.map((item) => {
              const entry = SHIPS_CATALOG[item.shipId];
              const roleMeta = getShipCannonRoleMeta(
                entry.activeCannon.archetype,
                entry.activeCannon.roleBadgeVi,
                isEn
              );
              const RoleIcon = roleMeta.Icon;
              const voters = voteBreakdownByShip.get(item.shipId) ?? [];
              const isLeading = winningCandidate.shipId === item.shipId;
              const isVotedByMe = myActiveVote === item.shipId;
              const ownerShort =
                item.ownerName.length > 14
                  ? `${item.ownerName.slice(0, 13)}…`
                  : item.ownerName;

              return (
                <div
                  key={item.candidateKey}
                  data-testid={`council-ship-card-${item.shipId}`}
                  title={`${entry.name} (${entry.tier} · Lv.${item.level} · ${item.ownerName}) — ${entry.activeCannon.cannonName}: ${entry.activeCannon.shortSummary}`}
                  onClick={() => {
                    if (!locked) handleCastVote(item.shipId);
                  }}
                  className={`group rounded-xl border overflow-hidden flex flex-col justify-between transition-all ${
                    locked ? 'cursor-default' : 'cursor-pointer'
                  } ${
                    isLeading
                      ? 'border-amber-400/90 bg-[#101c36] ring-1 ring-amber-300/60 shadow-[0_6px_20px_rgba(251,191,36,0.18)]'
                      : isVotedByMe
                        ? 'border-cyan-400/75 bg-[#0d1930]'
                        : 'border-slate-800 bg-[#0b1224] hover:border-amber-400/60'
                  }`}
                >
                  {/* Full-Bleed Ship Artwork Gallery Frame (aspect-[16/10]) */}
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-950">
                    <img
                      src={resolveShipArtworkPath(entry)}
                      alt={entry.name}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050a16] via-[#050a16]/25 to-black/40" />

                    {/* Top-Left: #Rank + Tier | Top-Right: Votes + CP */}
                    <div className="absolute inset-x-1.5 top-1.5 flex items-center justify-between gap-1">
                      <div className="inline-flex items-center gap-1 min-w-0">
                        <span className="rounded bg-slate-950/92 border border-white/20 px-1.5 py-0.5 font-mono text-[9.5px] font-black text-amber-300 tabular-nums shadow">
                          #{entry.powerRankOrder}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-black leading-none bg-[#070b15]/92 ${
                            SHIP_TIER_PILL_CLASSES[entry.tier]
                          }`}
                        >
                          {entry.tier}
                        </span>
                      </div>

                      <div className="inline-flex items-center gap-1 shrink-0">
                        <span
                          className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 font-mono text-[9px] font-black tabular-nums shadow ${
                            voters.length > 0
                              ? 'border-emerald-300/80 bg-emerald-500/90 text-slate-950'
                              : 'border-white/15 bg-slate-950/88 text-slate-200'
                          }`}
                        >
                          <ThumbsUp className="w-2.5 h-2.5 shrink-0" />
                          <span>
                            {voters.length}/{totalTeamVoters}
                          </span>
                        </span>
                        <span className="hidden sm:inline-flex rounded bg-slate-950/88 border border-white/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-amber-200 tabular-nums">
                          {item.combatPowerScore.toLocaleString('en-US')}
                        </span>
                      </div>
                    </div>

                    {/* Bottom Overlay on Artwork: Bold Ship Name + Short Skill Tag + Tiny Owner Chip */}
                    <div className="absolute inset-x-2 bottom-1.5 space-y-1">
                      <div className="flex items-baseline justify-between gap-1.5">
                        <div className="font-display text-sm font-black text-white truncate drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                          {entry.name}
                        </div>
                        <span className="rounded bg-slate-950/85 border border-cyan-400/35 px-1.5 py-0.5 font-mono text-[9px] font-bold text-cyan-200 shrink-0 truncate max-w-[46%]">
                          Lv.{item.level} · {ownerShort}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[8.5px] font-black uppercase tracking-wide max-w-[78%] bg-[#070b15]/92 ${roleMeta.pillClass}`}
                        >
                          <RoleIcon className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">{roleMeta.shortRoleLabel}</span>
                        </span>
                        {isLeading && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[8.5px] font-black text-stone-950 shrink-0 shadow">
                            <Crown className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Sleek Single-Row Footer: Voter Pills / Key Buff Chip + Vote Action Button */}
                  <div className="px-2 py-1.5 border-t border-white/10 bg-[#081020] flex items-center justify-between gap-1.5">
                    <div className="min-w-0 flex items-center gap-1 overflow-hidden">
                      {voters.length > 0 ? (
                        voters.slice(0, 2).map((v) => (
                          <span
                            key={v.uid}
                            className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold border truncate max-w-[72px] ${
                              v.isMe
                                ? 'border-amber-300/70 bg-amber-400/20 text-amber-200'
                                : 'border-cyan-400/45 bg-cyan-950/60 text-cyan-200'
                            }`}
                          >
                            {v.name}
                          </span>
                        ))
                      ) : (
                        buildCompactShipBuffChips(entry.activeCannon, isEn, 1).map((chip) => (
                          <span
                            key={chip.key}
                            className={`rounded border px-1.5 py-0.5 text-[9px] font-bold truncate ${chip.toneClass}`}
                          >
                            {chip.label}
                          </span>
                        ))
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={locked}
                      data-testid={`vote-ship-btn-${item.shipId}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCastVote(item.shipId);
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-black transition-colors whitespace-nowrap shrink-0 ${
                        locked ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer'
                      } ${
                        isVotedByMe
                          ? 'border border-emerald-300 bg-emerald-500/25 text-emerald-100'
                          : 'bg-amber-400 hover:bg-amber-300 text-stone-950'
                      }`}
                    >
                      {isVotedByMe ? (
                        <>
                          <Check className="w-3 h-3 shrink-0" />
                          <span>{isEn ? 'Voted' : 'Đã Bầu'}</span>
                        </>
                      ) : (
                        <>
                          <ThumbsUp className="w-3 h-3 shrink-0" />
                          <span>{isEn ? 'Vote' : 'Bầu'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right 5 Cols: Live Team Ship Discussion Box ('Thảo Luận Chiến Thuật Chọn Thuyền') */}
        <div
          data-testid={`${testId}-discussion-box`}
          className="lg:col-span-5 min-w-0 rounded-xl border border-cyan-400/35 bg-[#060b18] p-3 flex flex-col justify-between gap-2.5"
        >
          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
            <h4 className="text-xs font-black uppercase tracking-wider text-cyan-200 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              <span>
                {isEn
                  ? 'Tactical Ship Discussion'
                  : 'Thảo Luận Chiến Thuật'}
              </span>
            </h4>
            <span className="text-[10px] font-semibold text-emerald-300">
              {isEn ? 'Live Sync' : 'Đồng Bộ'}
            </span>
          </div>

          {/* Scrollable Live Chat Log */}
          <div
            ref={chatScrollRef}
            className={`space-y-2 overflow-y-auto pr-1 ${
              compact ? 'max-h-[125px] min-h-[100px]' : 'max-h-[175px] min-h-[120px]'
            }`}
          >
            {mergedMessages.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-800 bg-[#091020] p-3 text-[11px] text-slate-400 text-center">
                {isEn
                  ? 'Tap a quick strategy pill below or chat with your squad!'
                  : 'Bấm nhanh gợi ý bên dưới hoặc nhắn đồng đội chốt thuyền!'}
              </div>
            ) : (
              mergedMessages.map((msg) => {
                const isMine = msg.senderUid === myUid;
                const suggestedEntry =
                  msg.suggestedShipId && isValidShipId(msg.suggestedShipId)
                    ? SHIPS_CATALOG[msg.suggestedShipId]
                    : null;
                const canVoteSuggested = Boolean(
                  suggestedEntry && pool.some((p) => p.shipId === suggestedEntry.id)
                );

                return (
                  <div
                    key={msg.id}
                    className={`rounded-xl border px-2.5 py-2 text-xs space-y-1 ${
                      isMine
                        ? 'border-amber-400/40 bg-amber-500/10'
                        : 'border-slate-800 bg-[#0b1326]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span
                        className={`font-black truncate ${
                          isMine ? 'text-amber-300' : 'text-cyan-300'
                        }`}
                      >
                        {isMine
                          ? isEn
                            ? `${msg.senderName} (You)`
                            : `${msg.senderName} (Bạn)`
                          : <PlayerTag name={msg.senderName} />}
                      </span>
                      {suggestedEntry && (
                        <button
                          type="button"
                          disabled={!canVoteSuggested}
                          onClick={() => {
                            if (canVoteSuggested) {
                              handleCastVote(suggestedEntry.id);
                            }
                          }}
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold shrink-0 ${
                            canVoteSuggested
                              ? 'border border-amber-300/60 bg-amber-400/20 text-amber-200 hover:bg-amber-400 hover:text-stone-950 cursor-pointer'
                              : 'border border-slate-700 bg-slate-900 text-slate-400'
                          }`}
                        >
                          <Anchor className="w-2.5 h-2.5 shrink-0" />
                          <span>
                            #{suggestedEntry.powerRankOrder} {suggestedEntry.name}
                          </span>
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-100 leading-snug break-words">
                      {isEn && msg.textEn ? msg.textEn : msg.text}
                    </p>
                  </div>
                );
              })
            )}
          </div>

          {/* 4 One-Click Tactical Discussion Pills */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {tacticalQuickPills.map((pill) => (
              <button
                key={pill.id}
                type="button"
                disabled={locked}
                data-testid={`ship-chat-pill-${pill.id}`}
                onClick={() =>
                  handlePostDiscussion(isEn ? pill.labelEn : pill.labelVi, pill.shipId)
                }
                className="rounded-lg border border-slate-700/90 bg-[#0b1428] hover:border-amber-300/75 hover:bg-[#12203d] disabled:opacity-50 px-2.5 py-1.5 text-left text-[10px] font-bold text-slate-200 hover:text-amber-200 transition-colors cursor-pointer truncate"
                title={isEn ? pill.labelEn : pill.labelVi}
              >
                {isEn ? pill.labelEn : pill.labelVi}
              </button>
            ))}
          </div>

          {/* Clean Chat Text Input + Send Button */}
          <div className="flex items-center gap-1.5 pt-1">
            <input
              type="text"
              disabled={locked}
              data-testid={`${testId}-chat-input`}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (!locked && chatInput.trim()) {
                    handlePostDiscussion(chatInput);
                    setChatInput('');
                  }
                }
              }}
              maxLength={180}
              placeholder={
                isEn
                  ? 'Discuss ship choice with your squad...'
                  : 'Nhắn thảo luận chọn thuyền với đồng đội...'
              }
              className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none disabled:opacity-50"
            />
            <button
              type="button"
              data-testid={`${testId}-chat-send-btn`}
              disabled={locked || !chatInput.trim()}
              onClick={() => {
                if (!locked && chatInput.trim()) {
                  handlePostDiscussion(chatInput);
                  setChatInput('');
                }
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-45 px-3 py-1.5 text-xs font-black text-stone-950 transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Send' : 'Gửi'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
