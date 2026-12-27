import type { PublicRankFields } from './leaderboards.ts';
import type { FighterId } from './economyCatalog.ts';
import type { BossMoveId, BossMoveNet } from './bossMoves.ts';
import type { CrowdControlNetEntry } from './crowdControl.ts';
import type { BountyRankTier, MobaMapThemeId } from './combatConstants.ts';
import type { DraftLane } from './draftLanes.ts';
import type { MapDuelNetState, RpsThrow } from './mapDuel.ts';
import type { MobaFeedLine } from './mobaFeed.ts';
import type {
  MirageAfterimageNetState,
  MobaBushRuntimeNetState,
  MobaBushVfxEvent,
} from './bushConfig.ts';

export type {
  MirageAfterimageNetState,
  MobaBushRuntimeNetState,
  MobaBushVfxEvent,
};

export type OnlineQueueMode =
  | 'RANKED_1V1'
  | 'RANKED_1V1_TEAM_RELAY'
  | 'RANKED_3V3'
  | 'COOP_BOSS_RAID'
  | 'TREASURE_RUSH_2V2';

export type MatchSlot = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export function normalizeOnlineQueueMode(raw: unknown): OnlineQueueMode {
  if (
    raw === 'RANKED_1V1_TEAM_RELAY' ||
    raw === '1V1_RELAY_3V3' ||
    raw === '1V1_TEAM_RELAY' ||
    raw === 'TEAM_RELAY_1V1'
  ) {
    return 'RANKED_1V1_TEAM_RELAY';
  }
  if (raw === 'RANKED_3V3' || raw === 'RANKED_TAG_3V3' || raw === '3V3') {
    return 'RANKED_3V3';
  }
  if (raw === 'COOP_BOSS_RAID') return 'COOP_BOSS_RAID';
  if (raw === 'TREASURE_RUSH_2V2') return 'TREASURE_RUSH_2V2';
  return 'RANKED_1V1';
}

export type FriendPresenceStatus =
  | 'ONLINE_LOBBY'
  | 'ONLINE_QUEUE'
  | 'ONLINE_ROOM'
  | 'ONLINE_MATCH'
  | 'OFFLINE';

export interface SocialCaptainEntry {
  uid: string;
  username: string;
  bountyElo: number;
  rankTier: string;
  wins: number;
  showcaseFighterId: string;
  showcaseSkinId: string;
  customAvatarUrl?: string | null;
  equippedShipId?: string | null;
  equippedShipLevel?: number;
  isVip: boolean;
  isFriend: boolean;
  isCrewmate: boolean;
  presence: FriendPresenceStatus;
  roomCode: string | null;
  lastSeenLabelVi: string;
}

export interface RoomInvitePayload {
  inviteId: string;
  fromUid: string;
  fromUsername: string;
  fromFighterId: string;
  fromBountyElo: number;
  fromRankTier: string;
  roomCode: string;
  mode: OnlineQueueMode;
  sentAtMs: number;
}

export interface PrivateRoomParticipant {
  /** Account avatar, independent of the hero selected for this match. */
  showcaseFighterId?: FighterId;
  customAvatarUrl?: string | null;
  uid: string;
  username: string;
  fighterId: FighterId;
  skinId: string;
  bountyElo: number;
  rankTier: string;
  team: 1 | 2;
  slot: MatchSlot;
  isBot?: boolean;
  equippedShipId?: string | null;
  equippedShipLevel?: number;
  ownedShips?: string[];
  shipLevels?: Record<string, number>;
  votedShipId?: string | null;
}

export interface RoomShipChatMessage {
  id: string;
  senderUid: string;
  senderName: string;
  text: string;
  /** Lines by [BOT]s come in both languages; each client shows its own. */
  textEn?: string;
  suggestedShipId?: string | null;
  createdAtMs: number;
}

/** Team-only chat line inside a 5v5 match. */
export interface MobaChatMessage {
  id: string;
  senderUid: string;
  senderName: string;
  team: 1 | 2;
  text: string;
  textEn?: string;
  createdAtMs: number;
}

export interface PrivateRoomState {
  roomCode: string;
  mode: OnlineQueueMode;
  host: PlayerPublicSummary;
  participants?: PrivateRoomParticipant[];
  shipVotes?: Record<string, string>;
  selectedTeamShipId?: string;
  selectedTeamShipLevel?: number;
  shipChatMessages?: RoomShipChatMessage[];
}

export interface PlayerPublicSummary {
  uid: string;
  username: string;
  bountyElo: number;
  rankTier: BountyRankTier;
  wins: number;
  matchesPlayed: number;
  winStreak: number;
  showcaseFighterId: FighterId;
  showcaseSkinId: string;
  posterFrameId: string;
  avatarFrameId?: string;
  profileBannerTheme?: string;
  profileBio?: string;
  customAvatarUrl?: string | null;
  equippedShipId?: string | null;
  equippedShipLevel?: number;
  isVip: boolean;
  isBot?: boolean;
  /** Human players only, see PublicRankFields. */
  rankedRp?: PublicRankFields['rankedRp'];
  topRank?: PublicRankFields['topRank'];
}

export interface CombatActorNetState {
  ultimateCooldownSec?: number;
  passive?: import('./ultimatePassives').PassiveView|null;
  /** Further presses of the running R, as everybody may see them. */
  step?: import('./ultimateSteps').StepView|null;
  uid: string;
  slot: MatchSlot;
  team: 1 | 2;
  fighterId: FighterId;
  skinId: string;
  x: number;
  y: number;
  z: number;
  facingYaw: number;
  hp: number;
  maxHp: number;
  rage: number;
  skillEnergy: number;
  formIndex: number;
  state: string;
  isDowned?: boolean;
  reviveProgress?: number;
  damageDealt: number;
  maxCombo: number;
}

export interface BossTelegraphZone {
  id: string;
  x: number;
  z: number;
  radius: number;
  remainingSec: number;
  maxSec: number;
  label: string;
}

export interface BossRaidNetState {
  bossFighterId: FighterId;
  bossName: string;
  phase: 1 | 2 | 3;
  hp: number;
  maxHp: number;
  x: number;
  z: number;
  actionLabel: string;
  telegraphs: BossTelegraphZone[];
  dpsBoard: Array<{ uid: string; username: string; damage: number }>;
}

export interface TreasureZoneNetState {
  zoneId: 'A' | 'B' | 'C';
  label: string;
  x: number;
  z: number;
  radius: number;
  ownerTeam: 0 | 1 | 2;
  capturingTeam: 0 | 1 | 2;
  captureProgress: number; // 0.0 -> 1.0
}

export interface TreasureRushNetState {
  timeRemainingSec: number;
  team1Points: number;
  team2Points: number;
  dominationTeam: 0 | 1 | 2;
  dominationTimerSec: number;
  zones: TreasureZoneNetState[];
}

export interface UltimateCastNetPayload {
  origin?: { x: number; z: number };
  target?: { x: number; z: number };
  skillName: string;
  subtitle: string;
  accent: string;
  formIndex: number;
  subMode?: 'boundman' | 'snakeman';
  characterId?: FighterId;
  /** Set on every press after the first (shared/ultimateSteps). */
  stage?: number;
  /** Held back: 0 while it still grows, the percent of a full charge once it is let go. */
  power?: number;
  /** The caster (blink), the other hero (swap) or the thrown one (shove, a distance) is moved by this press. */
  blink?: { x: number; z: number };
  swap?: { x: number; z: number };
  shove?: { x: number; z: number };
  /** A stance instead of a strike. */
  guard?: boolean;
}

export type MobaPingType = 'attack' | 'retreat' | 'gather' | 'danger';
export type MobaLaneName = 'top' | 'mid' | 'bot';
export type MobaTowerNetTier =
  | 'outer_top'
  | 'inner_top'
  | 'base_top'
  | 'outer_mid'
  | 'inner_mid'
  | 'base_mid'
  | 'outer_bot'
  | 'inner_bot'
  | 'base_bot'
  | 'nexus';
export type MobaMinionType = 'melee' | 'ranged' | 'cannon' | 'super' | 'mini_kraken';
export type MobaMonsterType =
  | 'red_buff'
  | 'blue_buff'
  | 'wolves'
  | 'giant_crab'
  | 'baboon_swordsman'
  | 'sea_ostrich'
  | 'sea_king'
  | 'kraken';

export type MobaHeroBuffId = 'red_buff' | 'blue_buff' | 'kraken_buff' | 'kraken_emperor';
export type MobaSummonerSpellId = 'flash' | 'heal' | 'sprint' | 'execute' | 'barrier' | 'smite';

export interface MobaHeroBuffState {
  id: MobaHeroBuffId;
  remainingSec: number;
}

export interface MobaHeroNetState {
  ultimateCooldownSec?: number;
  passive?: import('./ultimatePassives').PassiveView|null;
  trait?: import('./heroKits').TraitView;
  /** Empowered basic attack ready after Q/E: band, charges, ms left. */
  follow?: import('./followUps').FollowView;
  /** Jungle tool stacks (0..60) from monster kills. */
  jungleStacks?: number;
  /** Only sent for visible heroes. The aimed point is independent of the viewer's nearest enemy. */
  areaAim?: { x: number; z: number };
  ultimateAim?: { x:number; z:number; fromX:number; fromZ:number; started:number; elapsed:number;
    /** Press number after the first, extra centres, and the charge in percent while held / once released. */
    stage?:number; also?:{x:number;z:number}[]; hold?:number; power?:number } | null;
  /** Teammates only: ms this hero's vote for a joint ultimate still stands; all three have agreed (and who chooses the ground); seconds until the team may do it again. */
  unionCall?: number;
  unionPact?: { ms: number; chooser: boolean };
  unionWait?: number;
  /** What the R button does next. */
  step?: import('./ultimateSteps').StepView|null;
  uid: string;
  slot: MatchSlot;
  team: 1 | 2;
  username: string;
  fighterId: FighterId;
  skinId: string;
  x: number;
  y: number;
  z: number;
  facingYaw: number;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  level: number;
  xp: number;
  xpToNext: number;
  gold: number;
  /** Awaken bar 0..MOBA_PROGRESSION.awaken.max (separate from `rage`). */
  awaken?: number;
  farmGold?: number;
  awakenUnlockTier?: number;
  unlockedFormTier?: number;
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  towerDamage: number;
  heroDamage: number;
  alive: boolean;
  respawnSec: number;
  inBush: boolean;
  revealedInBush?: boolean;
  ambushEdgeReady?: boolean;
  bushId: string | null;
  recalling: boolean;
  recallRemainingSec: number;
  disconnected: boolean;
  abandoned: boolean;
  items: string[];
  walkSpeed?: number;
  hastePct?: number;
  basicSpeedPct?: number;
  buffs: MobaHeroBuffState[];
  state: string;
  formIndex: number;
  subMode?: 'boundman' | 'snakeman';
  visibleToViewer?: boolean;
  rage?: number;
  maxRage?: number;
  shieldHp?: number;
  summonerSpellId?: MobaSummonerSpellId;
  summonerCooldownSec?: number;
  summonerMaxCooldownSec?: number;
  /** Active crowd-control effects (stun, slow, airborne, root, silence, knockback, pull) */
  cc?: CrowdControlNetEntry[];
}

export interface MobaTowerNetState {
  id: string;
  team: 1 | 2;
  lane: MobaLaneName | 'nexus';
  tier: MobaTowerNetTier;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  vulnerable: boolean;
  range: number;
  targetKind: 'none' | 'minion' | 'hero';
  targetId: string | null;
  targetX: number | null;
  targetZ: number | null;
  consecutiveHits: number;
  earlyArmorActive: boolean;
  hasAttackingMinionInRange?: boolean;
}

export interface MobaMinionNetState {
  id: number;
  team: 1 | 2;
  lane: MobaLaneName;
  kind: MobaMinionType;
  x: number;
  z: number;
  facingYaw: number;
  hp: number;
  maxHp: number;
  attacking: boolean;
  /** Turned into a kraken by the blessing of the last kraken. */
  kr?: 1;
  y?: number;
  cc?: CrowdControlNetEntry[];
}

export interface MobaMonsterNetState {
  id: string;
  kind: MobaMonsterType;
  teamSide: 0 | 1 | 2;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  facingYaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnSec: number;
  inCombat: boolean;
  attacking?: boolean;
  attackSeq?: number;
  evolved10Min?: boolean;
  /** Monster level, one more per minute of the match. */
  lv?: number;
  /** Form of a river boss, left out for the first one. */
  st?: 2 | 3;
  /** Left the map for good. */
  gone?: 1;
  /** Announced attack of a jungle camp in progress: which one and the milliseconds until it lands. */
  mv?: [move: BossMoveId, landsInMs: number];
  y?: number;
  cc?: CrowdControlNetEntry[];
}

export interface MobaSurrenderVoteState {
  team: 1 | 2;
  active: boolean;
  yesUids: string[];
  noUids: string[];
  requiredVotes: number;
  secondsRemaining: number;
}

export type MobaEventKind =
  | 'tower_destroyed'
  | 'monster_slain'
  | 'hero_kill'
  | 'buff_gained'
  | 'recall_complete'
  | 'surrender_result'
  | 'kraken_vanguard_spawn'
  | 'boss_evolved'
  | 'summoner_cast'
  | 'revive_triggered'
  | 'player_reconnected'
  | 'player_abandoned'
  | 'support_pulse'
  | 'follow_up'
  /** A well played R paid off; `detailKey` is an `UltimateMoment`. */
  | 'r_moment'
  | 'boss_move'
  /** Three heroes of a team strike together; `union` says who. */
  | 'union_strike';

export interface MobaEventNetPayload {
  id: string;
  kind: MobaEventKind;
  team: 0 | 1 | 2;
  actorUid?: string;
  actorName?: string;
  actorFighterId?: FighterId;
  targetUid?: string;
  targetName?: string;
  targetFighterId?: FighterId;
  detailKey?: string;
  x?: number;
  z?: number;
  /** follow_up: where the strike goes. */
  tx?: number;
  tz?: number;
  goldReward?: number;
  killStreak?: number;
  multiKill?: number;
  isFirstBlood?: boolean;
  isShutdown?: boolean;
  /** hero_kill: this kill left every hero of the victim's team dead (team wipe / ACE). */
  teamWipe?: boolean;
  monsterEvolved?: boolean;
  /** Form of the river boss that was beaten, when it was not its first one. */
  monsterStage?: 2 | 3;
  /** boss_move: announced attack with its marked area (left out when the attack is called off). */
  bossMove?: BossMoveNet;
  union?: import('./unions').UnionNet;
  createdAtMs: number;
}

export interface VoicePeerNetSummary {
  uid: string;
  username: string;
  team: 1 | 2;
  inCall: boolean;
  muted: boolean;
  speaking: boolean;
}

export interface RelayTeamMemberNetState {
  uid: string;
  slot: MatchSlot;
  team: 1 | 2;
  username: string;
  fighterId: FighterId;
  skinId: string;
  hp: number;
  maxHp: number;
  rage: number;
  alive: boolean;
  isBot: boolean;
}

export interface RelayPendingTagRequest {
  requesterUid: string;
  requesterSlot: MatchSlot;
  requesterName: string;
  requesterFighterId: FighterId;
  expiresAtMs: number;
}

export interface RelayBattleNetState {
  mode: 'RANKED_1V1' | 'RANKED_1V1_TEAM_RELAY';
  team1ActiveSlot: MatchSlot;
  team2ActiveSlot: MatchSlot;
  members: RelayTeamMemberNetState[];
  pendingTagByTeam: {
    1: RelayPendingTagRequest | null;
    2: RelayPendingTagRequest | null;
  };
  pendingTagRequestsByTeam?: {
    1: RelayPendingTagRequest[];
    2: RelayPendingTagRequest[];
  };
  swapCooldownSecByTeam: { 1: number; 2: number };
  lastSwapNotice?: {
    team: 1 | 2;
    outName: string;
    inName: string;
    inFighterId: FighterId;
    reason: 'tag_v' | 'ko_auto';
    atMs: number;
  } | null;
}

// ==================== CLIENT -> SERVER PACKETS ====================

export type ClientWsPacket =
  | { type: 'region_rtt'; rtt: Record<string, number> }
  | { type: 'region_retry'; roomCode: string }
  | {
      type: 'auth';
      token: string;
    }
  | {
      type: 'ping';
      clientTime: number;
    }
  | {
      type: 'ws_ping';
      t: number;
    }
  | {
      type: 'queue_join';
      mode: OnlineQueueMode;
      fighterId: FighterId;
      squadIds: [FighterId, FighterId, FighterId];
      skinId: string;
      autoFillBots?: boolean;
    }
  | {
      type: 'queue_cancel';
    }
  | {
      type: 'room_create_private';
      mode: OnlineQueueMode;
      fighterId: FighterId;
      squadIds: [FighterId, FighterId, FighterId];
      skinId: string;
      autoFillBots?: boolean;
    }
  | {
      type: 'room_join_private';
      roomCode: string;
      fighterId: FighterId;
      squadIds: [FighterId, FighterId, FighterId];
      skinId: string;
    }
  | {
      type: 'room_leave';
    }
  | {
      /** Back into the running match this account belongs to. Answered with `match_start`, or `match_over` when it has ended. */
      type: 'match_return';
    }
  | {
      type: 'room_add_bot';
      roomCode?: string;
      slot?: MatchSlot;
      team?: 1 | 2;
      fighterId?: FighterId;
      replace?: boolean;
    }
  | {
      type: 'room_remove_bot';
      roomCode?: string;
      uid?: string;
      slot?: MatchSlot;
      all?: boolean;
    }
  | {
      type: 'room_fill_bots';
      roomCode?: string;
    }
  | {
      type: 'start_private_room_match';
      autoFill?: boolean;
      autoFillBots?: boolean;
    }
  | {
      type: 'ROOM_VOTE_SHIP';
      shipId: string;
    }
  | {
      type: 'ROOM_SHIP_CHAT';
      text: string;
      suggestedShipId?: string | null;
    }
  | {
      type: 'room_lock_ship';
      shipId?: string;
    }
  | {
      type: 'draft_select';
      fighterId: FighterId;
      squadIds?: [FighterId, FighterId, FighterId];
      skinId?: string;
      stageId?: string;
      locked: boolean;
    }
  | {
      type: 'draft_ban';
      fighterId: FighterId;
    }
  | {
      /** 5v5: the lane, the support spell and the companion a player brings, shown to both teams. */
      type: 'draft_setup';
      lane?: DraftLane | null;
      spellId?: MobaSummonerSpellId;
      petId?: string | null;
    }
  | {
      type: 'draft_rps';
      hand: RpsThrow;
    }
  | {
      type: 'draft_map_pick';
      mapTheme: MobaMapThemeId;
    }
  | {
      type: 'match_ready_check';
      checkId: string;
      accept: boolean;
    }
  | {
      type: 'moba_ping';
      pingType: MobaPingType;
      x: number;
      z: number;
    }
  | {
      /** Said to the own team only. */
      type: 'moba_chat';
      text: string;
    }
  | {
      type: 'moba_recall';
      cancel?: boolean;
    }
  | {
      /** Kiểu Gear 4 của Luffy, chỉ để hiển thị cho người khác. */
      type: 'moba_form_style';
      subMode: 'boundman' | 'snakeman';
    }
  | {
      /** Spend a full Awaken bar to unlock the next locked form early. */
      type: 'moba_awaken_unlock';
    }
  | {
      type: 'moba_shop_buy';
      itemId: string;
      sellSlotIndex?: number;
    }
  | {
      type: 'moba_surrender_vote';
      vote: 'yes' | 'no';
    }
  /** A vote for the joint ultimate; with a place: the ground chosen by the one of the three who was drawn. */
  | {
      type: 'moba_union';
      x?: number;
      z?: number;
    }
  /** R pressed again: the next part of the running ultimate, aimed at this place. */
  | {
      type: 'moba_step';
      x: number;
      z: number;
    }
  | {
      type: 'moba_cast_ultimate';
      x: number;
      z: number;
    }
  /** Where the own running beam should turn to. */
  | {
      type: 'moba_steer';
      x: number;
      z: number;
    }
  | {
      /** Fired once when Q/E leaves the jaws. The simulation finds targets even outside allied vision. */
      type: 'moba_breath';
      slot: 'U_neutral' | 'I_neutral' | 'link_U_neutral' | 'link_I_neutral';
      yaw: number;
    }
  | {
      type: 'moba_sky_rain';
      x: number;
      z: number;
      light: boolean;
    }
  | {
      type: 'moba_attack_entity';
      targetKind: 'hero' | 'minion' | 'tower' | 'monster';
      targetId: string;
      damage: number;
      moveName: string;
      skillSlot?: string;
    }
  | {
      /** Q or E pressed again: the next step of the hero's chain, aimed at x/z. Its hits follow as `moba_attack_entity`. */
      type: 'moba_recast';
      band: 'Q' | 'E';
      step: number;
      x: number;
      z: number;
    }
  | {
      type: 'moba_cast_summoner';
      dirX?: number;
      dirZ?: number;
      /** The place pointed at, when the player picked the target of Execute or Smite themselves. */
      aimX?: number;
      aimZ?: number;
    }
  | {
      type: 'moba_select_summoner';
      spellId: MobaSummonerSpellId;
    }
  | {
      /** Opt in to 30 Hz `moba_snapshot_delta` packets (client merges via shared/mobaSnapshotDelta.ts). */
      type: 'moba_net_caps';
      delta: boolean;
      /** 2 = compact deltas: `heroesBySlot` instead of uid-keyed `heroes`, and `bushPatch`. */
      v?: number;
    }
  | {
      type: 'combat_input';
      seq: number;
      x: number;
      y: number;
      z: number;
      facingYaw: number;
      state: string;
      formIndex: number;
      skillEnergy: number;
      rage: number;
      attackEvent?: {
        targetUid?: string;
        /** Optional client display hint only; ignored by authoritative server damage lookup (P0-2). */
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
      reviveTargetUid?: string;
    }
  | {
      type: 'match_report_complete';
      winnerSlot: 1 | 2;
      p1Damage: number;
      p1MaxCombo: number;
      durationSec: number;
    }
  | {
      type: 'voice_state';
      roomCode?: string;
      inCall: boolean;
      muted: boolean;
      speaking?: boolean;
    }
  | {
      type: 'voice_signal';
      roomCode?: string;
      targetUid: string;
      signalType: 'offer' | 'answer' | 'ice';
      sdp?: string;
      candidate?: unknown;
    }
  | {
      type: 'relay_tag_request';
    }
  | {
      type: 'relay_tag_accept';
      requesterUid?: string;
      requestIndex?: 0 | 1;
    }
  | {
      type: 'relay_tag_decline';
      requesterUid?: string;
      requestIndex?: 0 | 1;
    }
  | {
      type: 'relay_solo_switch';
      benchIndex: 0 | 1 | 2;
    };

// ==================== SERVER -> CLIENT PACKETS ====================

export interface MatchSettlementPayload {
  matchId: string;
  roomCode: string;
  mode: OnlineQueueMode;
  didWin: boolean;
  mvpUid?: string;
  goldEarned: number;
  vipBonusGold: number;
  mvpBonusGold: number;
  /** The second helping of gold on a treasure weekend, already in `goldEarned`. */
  weekendGold?: number;
  /** Star shells for the event of the week. */
  sea?: import('./seaEvents').SeaGain;
  passXpEarned: number;
  bountyDelta: number;
  newBountyElo: number;
  newRankTier: BountyRankTier;
  rankedRpDelta?: number;
  newRankedRp?: number;
  /** Mastery (heroMastery.ts) this match earned with the hero that was played, and its points now. */
  mastery?: { heroId: FighterId; gain: number; points: number };
  /** What everybody of both teams did. */
  report?: import('./matchReport').MatchReport;
  canDoubleGoldViaAd: boolean;
  performanceScore?: number;
  performanceGrade?: 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';
  statBountyBreakdown?: {
    damageBounty: number;
    comboBounty: number;
    dominanceBounty: number;
    streakBounty: number;
    rankPromotionBounty: number;
  };
}

export type ServerWsPacket =
  | { type: 'region_probe'; nodes: Record<string, string> }
  | { type: 'region_join'; region: string; url: string; ticket: string; roomCode: string }
  | { type: 'region_stop'; roomCode: string; interrupted: boolean }
  | {
      type: 'auth_ok';
      uid: string;
      onlinePlayers: number;
    }
  | {
      type: 'pong';
      clientTime: number;
      serverTime: number;
    }
  | {
      type: 'ws_pong';
      t: number;
    }
  | {
      type: 'queue_status';
      mode: OnlineQueueMode;
      elapsedSec: number;
      estimatedBotBackfillSec?: number;
      foundCount?: number;
      requiredCount?: number;
      queueLockRemainingSec?: number;
    }
  | {
      type: 'match_ready_check';
      checkId: string;
      mode: OnlineQueueMode;
      secondsRemaining: number;
      acceptedCount: number;
      requiredCount: number;
      acceptedUids: string[];
      yourAccepted: boolean;
      status: 'PENDING' | 'ACCEPTED' | 'CANCELLED';
      reason?: string;
    }
  | {
      type: 'private_room_ready';
      roomCode: string;
      mode: OnlineQueueMode;
      host: PlayerPublicSummary;
      participants?: PrivateRoomParticipant[];
      shipVotes?: Record<string, string>;
      selectedTeamShipId?: string;
      selectedTeamShipLevel?: number;
      shipChatMessages?: RoomShipChatMessage[];
    }
  | {
      type: 'room_invite_received';
      invite: RoomInvitePayload;
    }
  | {
      type: 'draft_state';
      roomCode: string;
      mode: OnlineQueueMode;
      draftStage?: 'HERO_PICK' | 'SHIP_DRAFT' | 'BAN_PICK' | 'MAP_RPS' | 'MAP_PICK';
      mapDuel?: MapDuelNetState;
      mobaMapTheme?: MobaMapThemeId;
      banPickPhase?: 'BAN' | 'PICK';
      activeTurnIndex?: number;
      activeTurnSlots?: MatchSlot[];
      activeTurnTeam?: 1 | 2;
      turnSecondsRemaining?: number;
      bannedFighterIds?: FighterId[];
      banHistory?: Array<{ slot: MatchSlot; team: 1 | 2; fighterId: FighterId }>;
      secondsRemaining: number;
      shipDraftSecondsRemaining?: number;
      stageId: string;
      team1ShipId?: string;
      team1ShipLevel?: number;
      team1ShipLocked?: boolean;
      team1ShipRandomized?: boolean;
      team2ShipId?: string;
      team2ShipLevel?: number;
      team2ShipLocked?: boolean;
      team2ShipRandomized?: boolean;
      team1ShipVotes?: Record<string, string>;
      team2ShipVotes?: Record<string, string>;
      team1ShipChat?: RoomShipChatMessage[];
      team2ShipChat?: RoomShipChatMessage[];
      shipVotes?: Record<string, string>;
      selectedTeamShipId?: string;
      selectedTeamShipLevel?: number;
      shipChatMessages?: RoomShipChatMessage[];
      players: Array<{
        slot: number;
        team: 1 | 2;
        profile: PlayerPublicSummary;
        fighterId: FighterId;
        squadIds: [FighterId, FighterId, FighterId];
        skinId: string;
        locked: boolean;
        ownedShips?: string[];
        shipLevels?: Record<string, number>;
        votedShipId?: string | null;
        /** 5v5: the lane this seat goes to; `laneSet` once the player chose it. */
        lane?: DraftLane;
        laneSet?: boolean;
        spellId?: MobaSummonerSpellId;
        petId?: string | null;
      }>;
    }
  | {
      type: 'match_start';
      region?: string;
      roomCode: string;
      mode: OnlineQueueMode;
      stageId: string;
      mobaMapTheme?: MobaMapThemeId;
      isBotMatch: boolean;
      team1ShipId?: string;
      team1ShipLevel?: number;
      team2ShipId?: string;
      team2ShipLevel?: number;
      selectedTeamShipId?: string;
      selectedTeamShipLevel?: number;
      shipVotes?: Record<string, string>;
      players: Array<{
        slot: number;
        team: 1 | 2;
        profile: PlayerPublicSummary;
        fighterId: FighterId;
        squadIds: [FighterId, FighterId, FighterId];
        skinId: string;
        teamShipId?: string;
        teamShipLevel?: number;
        /** Mastery points with this hero (heroMastery.ts); for a bot what goes with its strength. */
        masteryPoints?: number;
        /** Bots only: ranked points of the rank whose play they have. Their profile carries no rank. */
        botRankRp?: number;
      }>;
    }
  | {
      type: 'room_snapshot';
      roomCode: string;
      mode: OnlineQueueMode;
      serverTick: number;
      actors: CombatActorNetState[];
      bossRaid?: BossRaidNetState;
      treasureRush?: TreasureRushNetState;
      shipVotes?: Record<string, string>;
      selectedTeamShipId?: string;
      selectedTeamShipLevel?: number;
      shipChatMessages?: RoomShipChatMessage[];
    }
  | {
      type: 'combat_sync';
      roomCode: string;
      senderUid: string;
      senderSlot: MatchSlot;
      senderTeam: 1 | 2;
      x?: number;
      y?: number;
      z?: number;
      facingYaw?: number;
      state?: string;
      formIndex?: number;
      hp?: number;
      rage?: number;
      skillEnergy?: number;
      attackEvent?: {
        targetUid?: string;
        damage: number;
        comboCount: number;
        moveName: string;
      };
      ultimateCast?: UltimateCastNetPayload;
      ultimateDodged?: boolean;
    }
  | {
      type: 'match_settled';
      settlement: MatchSettlementPayload;
    }
  | {
      type: 'voice_room_peers';
      roomCode: string;
      team: 1 | 2;
      peers: VoicePeerNetSummary[];
    }
  | {
      type: 'voice_peer_update';
      roomCode: string;
      peer: VoicePeerNetSummary;
    }
  | {
      type: 'voice_signal';
      roomCode: string;
      fromUid: string;
      fromUsername: string;
      signalType: 'offer' | 'answer' | 'ice';
      sdp?: string;
      candidate?: unknown;
    }
  | {
      type: 'moba_snapshot';
      roomCode: string;
      serverTick: number;
      /** Server wall clock (Date.now) when this snapshot's tick ran; use for interpolation clock sync. */
      serverTimeMs?: number;
      elapsedSec: number;
      fullSync: boolean;
      team1Kills: number;
      team2Kills: number;
      heroes: MobaHeroNetState[];
      towers: MobaTowerNetState[];
      minions: MobaMinionNetState[];
      removedMinionIds?: number[];
      monsters: MobaMonsterNetState[];
      bushes?: MobaBushRuntimeNetState[];
      bushEvents?: MobaBushVfxEvent[];
      mirages?: MirageAfterimageNetState[];
      surrender?: MobaSurrenderVoteState | null;
    }
  | {
      /**
       * Sent only to clients that opted in with `moba_net_caps {delta:true}`, ~30 Hz.
       * Entity arrays hold only CHANGED fields (always plus the key: uid / id). Merge with
       * `createMobaSnapshotMerger().apply(pkt)` from shared/mobaSnapshotDelta.ts, which returns a
       * complete `moba_snapshot`. A full `moba_snapshot` (fullSync:true) arrives every ~5 s.
       */
      type: 'moba_snapshot_delta';
      roomCode: string;
      serverTick: number;
      serverTimeMs: number;
      elapsedSec: number;
      team1Kills: number;
      team2Kills: number;
      heroes: Array<Partial<MobaHeroNetState> & { uid: string }>;
      /** v2 only (`moba_net_caps {v:2}`): hero patches keyed by seat slot; `heroes` is then empty. */
      heroesBySlot?: Array<Partial<MobaHeroNetState> & { slot: number }>;
      towers: Array<Partial<MobaTowerNetState> & { id: string }>;
      minions: Array<Partial<MobaMinionNetState> & { id: number }>;
      removedMinionIds?: number[];
      monsters: Array<Partial<MobaMonsterNetState> & { id: string }>;
      /** The whole bush list (sent when it changed). */
      bushes?: MobaBushRuntimeNetState[];
      /** v2 only: just the bushes that changed since the last packet, merged by id. */
      bushPatch?: Array<Partial<MobaBushRuntimeNetState> & { id: string }>;
      bushEvents?: MobaBushVfxEvent[];
      mirages?: MirageAfterimageNetState[];
      surrender?: MobaSurrenderVoteState | null;
    }
  | {
      /** Instant feedback to the attacker right after an accepted `moba_attack_entity`. */
      type: 'moba_hit_ack';
      targetKind: 'hero' | 'minion' | 'tower' | 'monster';
      targetId: string;
      damage: number;
      hpAfter: number;
      maxHp: number;
      killed: boolean;
      serverTick: number;
      serverTimeMs: number;
      /** Numbers to float over the map for this hit (and any gold it earned). */
      feed?: MobaFeedLine[];
    }
  | {
      /** This player's own damage and gold that did not come from a `moba_attack_entity`. */
      type: 'moba_feed';
      lines: MobaFeedLine[];
    }
  | {
      type: 'moba_event';
      event: MobaEventNetPayload;
    }
  | {
      type: 'moba_ping';
      senderUid: string;
      senderName: string;
      team: 1 | 2;
      pingType: MobaPingType;
      x: number;
      z: number;
      createdAtMs: number;
    }
  | {
      type: 'moba_chat';
      message: MobaChatMessage;
    }
  | {
      type: 'moba_surrender_vote';
      state: MobaSurrenderVoteState;
    }
  | {
      type: 'relay_state';
      roomCode: string;
      relay: RelayBattleNetState;
    }
  | {
      type: 'relay_solo_switch';
      uid: string;
      team: 1 | 2;
      benchIndex: 0 | 1 | 2;
    }
  | {
      type: 'match_over';
    }
  | {
      type: 'error_notice';
      message: string;
    };
