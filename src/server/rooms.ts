import { matchNodes, commonRegion, reserveMatch, type RegionalLink, type PingReport,
  type RegionalWorker, type Score } from './regionMatches.ts';
import { signatureBonus, signatureHit } from '../../shared/heroSignatures.ts';
import { addSignatureStacks, answerBlow, activatePassive, chargePassive, createPassive, passiveDamage, passiveView, phased,
  rewardPassive, settlePassive, canActivatePassive, type PassiveState } from '../../shared/ultimatePassives.ts';
import { createDrops, advanceDrops, dropReach, dropDamage, spendDrop } from '../../shared/ultimateDrops.ts';
import { drainHeal, supportHeal, ultimateDamage } from '../../shared/ultimateTechniques.ts';
import { CHARGE, chargePower, chargeShare, chargedSpec, openStep, rewardStep, stepHit, stepView, type StepState } from '../../shared/ultimateSteps.ts';
import { counterDuelStep, pressDuelStep, tickDuelStep, type DuelBody } from '../../shared/duelSteps.ts';
import { channelDuration, pulseDamage, ultimateSpec, aimUltimate, ultimateCooldownSeconds, type AimPoint, type UltimateCast } from '../../shared/ultimateTargeting.ts';
import { energyLink } from '../../shared/skillLinks.ts';
import crypto from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import { BotChatter, createBotChat, shipPitch, type BotChatMemory, type BotTalker } from '../../shared/botChat.ts';
import { driveMobaBots, getMobaBotInfo, registerMobaBotTiers } from './mobaBots.ts';
import {
  botBountyForLevel,
  botLevelForBounty,
  botStanding,
  getBotSkill,
  botLevelForRankedRp,
  createRng,
  assignTeamRoles,
  generateBotName,
  hashSeed,
  pickBotLevelNear,
} from './mobaBotSkill.ts';
import { MOBA_TICK_INTERVAL_MS, startDriftTimer, type DriftTimerHandle } from './mobaTickScheduler.ts';
import { MobaDeltaEncoder } from '../../shared/mobaSnapshotDelta.ts';
import {
  evaluateMatchReportHint,
  resolveAuthoritativeWinner,
} from './matchAuthority.ts';
import {
  checkCombatInputRateLimit,
  createActorAntiCheatState,
  priceUltimate,
  validateAndPriceAttack,
  validatePvpMove,
  type ActorAntiCheatState,
} from './combatValidator.ts';
import { WebSocketServer, WebSocket } from 'ws';
import {
  ALL_FIGHTER_IDS,
  EXCITEMENT_TIER_ORDER,
  FIGHTER_CATALOG,
  type FighterId,
  SKIN_CATALOG,
  isSkinCompatibleWithFighter,
} from '../../shared/economyCatalog.ts';
import {
  calculateBountyRankTier,
  INITIAL_BOUNTY_ELO,
  MOBA_MAP_CONFIG,
  MOBA_MAP_THEMES,
  RANKED_FAIR_PLAY_CAPS,
  type MobaMapThemeId,
  MOBA_SUMMONER_SPELL_MAP,
} from '../../shared/combatConstants.ts';
import {
  canPickFighterInMobaDraft,
  matchRankedBatch,
  MOBA_DRAFT_TURNS,
  selectMatchMvpUid,
  type MobaDraftTurnStep,
  type QueuePartyEntry,
} from '../../shared/mobaRules.ts';
import { getHeroRole } from '../../shared/heroRoles.ts';
import {
  isMobaMapThemeId,
  isRpsThrow,
  judgeRps,
  MAP_DUEL_TIMING,
  pickTeamCaptain,
  RPS_THROWS,
  type MapDuelNetState,
  type MapDuelRound,
  type RpsThrow,
} from '../../shared/mapDuel.ts';
import { DRAFT_LANE_MAP, isDraftLane, type DraftLane } from '../../shared/draftLanes.ts';
import {
  applyRankedMatchOutcome,
  normalizeRankedRp,
  type RankedMatchOutcome,
  type RankedQueueMode,
} from '../../shared/rankedLadder.ts';
import {
  buildSortedTeamShipPool,
  clampShipLevel,
  DEFAULT_STARTER_SHIP_ID,
  isValidShipId,
  SHIPS_CATALOG,
  type ShipId,
  type TeamShipCandidateItem,
} from '../../shared/shipsCatalog.ts';
import {
  normalizeOnlineQueueMode,
  type BossRaidNetState,
  type ClientWsPacket,
  type CombatActorNetState,
  type FriendPresenceStatus,
  type MatchSettlementPayload,
  type MatchSlot,
  type MobaSummonerSpellId,
  type OnlineQueueMode,
  type PlayerPublicSummary,
  type PrivateRoomParticipant,
  type RelayBattleNetState,
  type RelayTeamMemberNetState,
  type RoomInvitePayload,
  type RoomShipChatMessage,
  type MobaChatMessage,
  type MobaEventNetPayload,
  type ServerWsPacket,
  type TreasureRushNetState,
  type UltimateCastNetPayload,
  type VoicePeerNetSummary,
} from '../../shared/protocol.ts';
import { riftLine, type MatchReport } from '../../shared/matchReport.ts';
import { verifySessionToken } from './auth.ts';
import { MobaMatchSimulation } from './mobaSimulation.ts';
import {
  isFighterPlayableByUser,
  settleMatchForPlayer,
  toPublicSummary,
} from './services.ts';
import {
  formatMatchModeLabelVi,
  recordMatchHistoryForUser,
} from './socialProfileService.ts';
import { MIXED_SKILLS, ownsMixed, MOUSE_SKILLS } from '../../shared/mouseCombos.ts';
import { liveOpsStore } from './store.ts';

export interface OnlineHubMetrics {
  connectedSockets: number;
  activeRooms: number;
  matchmakingQueueSize: number;
}

export interface RealtimeHubTelemetry {
  inboundPackets: number;
  outboundPackets: number;
  inboundBytes: number;
  outboundBytes: number;
}

const mouseSkillByName = new Map<string, (typeof MOUSE_SKILLS)[number]>();
for (const skill of [...MOUSE_SKILLS,...MIXED_SKILLS]) {
  for (const name of [skill.id, skill.name, skill.nameEn]) mouseSkillByName.set(name, skill);
}

const hubTelemetry: RealtimeHubTelemetry = {
  inboundPackets: 0,
  outboundPackets: 0,
  inboundBytes: 0,
  outboundBytes: 0,
};

export function getRealtimeHubTelemetry(): RealtimeHubTelemetry {
  return { ...hubTelemetry };
}

const tickSamples = new Float32Array(300);
let tickIndex = 0;
let lastMobaTick = -Infinity;
const mobaMetrics = { reducedRate: false, deferredSnapshots: 0, slowSkips: 0, recoveryFulls: 0, overBudgetTicks: 0, readyChecks: 0 };

export function getRealtimePressure() {
  const recent = performance.now() - lastMobaTick < 2000;
  const samples = recent ? tickSamples.slice(0, Math.min(tickIndex, tickSamples.length)).sort() : [];
  return {
    ...mobaMetrics,
    tickSamples: samples.length,
    tickP95Ms: Math.round((samples[Math.ceil(samples.length * 0.95) - 1] ?? 0) * 100) / 100,
    socketLimit: MAX_CONCURRENT_SOCKETS,
  };
}

export interface SquadRoomMember {
  uid: string;
  username: string;
  seatIndex: number;
  slot: MatchSlot;
  team: 1 | 2;
  isHost: boolean;
  isReady: boolean;
  isBot: boolean;
  fighterId: FighterId;
  skinId: string;
  bountyElo: number;
  rankTier: string;
  rankedRp: number;
  isVip: boolean;
  equippedShipId?: string | null;
  equippedShipLevel?: number;
  ownedShips?: string[];
  shipLevels?: Record<string, number>;
  votedShipId?: string | null;
}

export interface SquadRoomSeat {
  seatIndex: number;
  seatNumber: number;
  slot: MatchSlot;
  team: 1 | 2;
  roleLabelVi: string;
  occupied: boolean;
  member: SquadRoomMember | null;
}

export interface SquadRoomStatePayload {
  roomCode: string;
  mode: OnlineQueueMode;
  queueMode: OnlineQueueMode;
  hostUid: string;
  host: PlayerPublicSummary;
  maxMembers: number;
  filledCount: number;
  emptySeatsCount: number;
  isFull: boolean;
  canStartStrict: boolean;
  autoFill: boolean;
  status: 'WAITING' | 'QUEUING' | 'DRAFT' | 'ACTIVE';
  isQueuing: boolean;
  queueElapsedSec: number;
  estimatedAutoFillSec: number;
  members: SquadRoomMember[];
  participants: PrivateRoomParticipant[];
  seats: SquadRoomSeat[];
  shipPool?: TeamShipCandidateItem[];
  shipVotes?: Record<string, string>;
  selectedTeamShipId?: string;
  selectedTeamShipLevel?: number;
  shipChatMessages?: RoomShipChatMessage[];
}

export interface ConnectedClient {
  regionPing?: PingReport;
  regionRetryAt?: number;
  ws: WebSocket;
  uid: string | null;
  roomCode: string | null;
  activeRoom: ActiveRoom | null;
  activeParticipant: RoomParticipant | null;
  queuedMode: OnlineQueueMode | null;
  queuedAtMs: number;
  fighterId: FighterId;
  squadIds: [FighterId, FighterId, FighterId];
  skinId: string;
  autoFillBots?: boolean;
  isAlive: boolean;
  connectedAtMs: number;
  rateTokens: number;
  lastRateRefillMs: number;
  /** Client opted in to 30 Hz `moba_snapshot_delta` (see shared/mobaSnapshotDelta.ts). */
  mobaDelta?: boolean;
  /** Client merges v2 compact deltas (`heroesBySlot`, `bushPatch`). */
  mobaDeltaV2?: boolean;
  /** Next delta-stream send must be a full snapshot (opt-in, or a delta was dropped by backpressure). */
  mobaNeedsFull?: boolean;
}

interface RoomParticipant {
  matchSkills?: string[];
  matchRp?: number;
  matchMastery?: number;
  passive?:PassiveState;
  /** Further presses of this duellist's running R. */
  step?:StepState & {form:number;snake:boolean};
  /** An R that is being held back, and since when. */
  charge?:{at:number;cast:UltimateCast};
  passiveCooldowns?: Map<FighterId,number>;
  ultimateReadyByFighter?: Map<FighterId, number>;
  uid: string;
  uidJson: string;
  uidIsAscii: boolean;
  combatSyncPrefix: string;
  slot: MatchSlot;
  team: 1 | 2;
  isBot: boolean;
  client: ConnectedClient | null;
  profile: PlayerPublicSummary;
  fighterId: FighterId;
  squadIds: [FighterId, FighterId, FighterId];
  skinId: string;
  ownedShips: string[];
  shipLevels: Record<string, number>;
  votedShipId: string | null;
  draftLocked: boolean;
  /** 5v5 draft: the lane asked for, the support spell and the companion shown to both teams. */
  draftLane?: DraftLane;
  draftSpellId?: MobaSummonerSpellId;
  draftPetId?: string | null;
  disconnectedAtMs: number | null;
  lastCombatRelayAtMs: number;
  /** When this player's latest match chat lines were sent (flood limit). */
  chatTimesMs?: number[];
  antiCheat?: ActorAntiCheatState;
  actor: CombatActorNetState;
}

interface PendingReadyCheck {
  checkId: string;
  mode: 'RANKED_3V3';
  createdAtMs: number;
  expiresAtMs: number;
  team1Parties: QueuePartyEntry[];
  team2Parties: QueuePartyEntry[];
  roster: Array<{
    uid: string;
    team: 1 | 2;
    slot: MatchSlot;
    bountyElo: number;
    fighterId: FighterId;
    squadIds: [FighterId, FighterId, FighterId];
    skinId: string;
    originWaitingRoomCode?: string;
    queuedAtMs: number;
  }>;
  acceptedUids: Set<string>;
}

export interface ActiveRoom {
  regionLink?: RegionalLink;
  regionStats?: Score[];
  workerResult?: (winner: 1 | 2) => void;
  roomCode: string;
  matchId: string;
  mode: OnlineQueueMode;
  queueMode: OnlineQueueMode;
  hostUid: string;
  maxMembers: number;
  autoFill: boolean;
  autoFillBots?: boolean;
  isQueuing: boolean;
  queuedAtMs: number;
  isPrivate: boolean;
  matchedViaQueue?: boolean;
  phase: 'WAITING_PRIVATE' | 'DRAFT' | 'ACTIVE' | 'FINISHED';
  stageId: string;
  createdAtMs: number;
  lastActivityAtMs: number;
  draftEndsAtMs: number;
  draftStage: 'HERO_PICK' | 'SHIP_DRAFT' | 'BAN_PICK' | 'MAP_RPS' | 'MAP_PICK';
  /** 5v5 only: captains' rock-paper-scissors for the right to pick the map. */
  mapDuel?: {
    captainUid: Record<1 | 2, string>;
    round: number;
    throws: { 1?: RpsThrow; 2?: RpsThrow };
    lastRound: MapDuelRound | null;
    winner: 1 | 2 | null;
    botActsAtMs: number;
    revealUntilMs: number;
  };
  /** 5v5 only: the map every player loads. */
  mobaMapTheme?: MobaMapThemeId;
  draftTurnIndex?: number;
  bannedFighterIds?: FighterId[];
  banHistory?: Array<{ slot: MatchSlot; team: 1 | 2; fighterId: FighterId }>;
  shipDraftEndsAtMs: number;
  botShipVoteAtMs: number;
  botShipAutoLockAtMs: number;
  startedAtMs: number;
  serverTick: number;
  tickOffset: number;
  snapshotDirty: boolean;
  reportedWinnerByTeam?: { 1?: 1 | 2; 2?: 1 | 2 };
  waitingShipPoolCache?: TeamShipCandidateItem[];
  waitingShipPoolDirty?: boolean;
  participants: RoomParticipant[];
  participantByUid: Map<string, RoomParticipant>;
  actorRefs: CombatActorNetState[];
  allUidsAscii?: boolean;
  shipVotes: Record<string, string>;
  selectedTeamShipId: string;
  selectedTeamShipLevel: number;
  shipChatMessages: RoomShipChatMessage[];
  team1ShipId: ShipId;
  team1ShipLevel: number;
  team1ShipLocked: boolean;
  team1ShipRandomized: boolean;
  team1ShipTouched: boolean;
  team2ShipId: ShipId;
  team2ShipLevel: number;
  team2ShipLocked: boolean;
  team2ShipRandomized: boolean;
  team2ShipTouched: boolean;
  team1ShipVotes: Record<string, ShipId>;
  team2ShipVotes: Record<string, ShipId>;
  team1ShipChat: RoomShipChatMessage[];
  team2ShipChat: RoomShipChatMessage[];
  /** What the room's [BOT]s said and are typing: 0 = waiting room, 1 and 2 = inside each team. */
  botChat?: Partial<Record<0 | 1 | 2, BotChatMemory>>;
  bossRaid?: BossRaidNetState;
  nextBossTelegraphAtMs?: number;
  treasureRush?: TreasureRushNetState;
  mobaSim?: MobaMatchSimulation;
  mobaSnapshotCounter?: number;
  /** Per-team delta encoders for clients that opted in with `moba_net_caps`. */
  mobaDeltaEnc?: Record<1 | 2, MobaDeltaEncoder>;
  mobaLegacyLastMs?: number;
  mobaBotUidsScratch?: string[];
  relayState?: RelayBattleNetState;
  relayBotAcceptAtMs?: Record<1 | 2, number>;
  relaySwapCooldownUntilMs?: Record<1 | 2, number>;
  relayNextBotSimAtMs?: number;
  /** Set true when any participant exceeds 20 anti-cheat violations in-match (unranked). */
  rankedInvalidated?: boolean;
  activeUltimates?: Record<
    1 | 2,
    {
      casterUid: string;
      castAtMs: number;
      damageApplied: number;
      dodged: boolean;
      pendingLethal: boolean;
      aim?: UltimateCast;
      resolved?: boolean;
      lastPulse?: number;
      dropped?: boolean;
      castForm?: number;
      snake?: boolean;
    } | null
  >;
  ultimateDodgeShieldUntilMs?: Record<1 | 2, number>;
}

const VOLATILE_MAX_BUFFERED = 65_536; // 64 KB backpressure ceiling so slow sockets never stall room broadcasts
const CRITICAL_MAX_BUFFERED = 1_048_576; // 1 MB ceiling for reliable lifecycle events
const MAX_WS_PAYLOAD_BYTES = 64 * 1024;
const MAX_CONCURRENT_SOCKETS = Math.max(
  1_000,
  Number(process.env.MAX_CONCURRENT_SOCKETS) || 4_500
); // Shared-NAT safe global cap supporting 1,000–3,000+ CCU + reconnect bursts cleanly
const SOCKET_RATE_LIMIT_PER_SEC = 120;
const MOBA_RECOVERY_MAX_BUFFERED = 16 * 1024;
// Safety-net full resync. Deltas ride TCP and a dropped delta already forces a full next tick,
// so ~25 KB fulls (5v5) every 5 s instead of every 3 s: fewer periodic bursts on slow links.
const MOBA_FULL_SNAPSHOT_EVERY_TICKS = 150;
const SIM_TICK_INTERVAL_MS = 50; // 20 Hz authoritative simulation tick (direct combat_sync stays 0ms hits / adaptive movement!)
const PVP_SNAPSHOT_TICK_STRIDE_LOW_LOAD = 10; // 500ms (2 Hz) reconciliation under normal load
const PVP_SNAPSHOT_TICK_STRIDE_HIGH_LOAD = 60; // 3000ms staggered clean heartbeat at 150+ active rooms (combat_sync streams live pose & snapshotDirty flushes instantly!)
const OBJECTIVE_SNAPSHOT_TICK_STRIDE_LOW_LOAD = 2; // 100ms (10 Hz) Boss Raid / Treasure Rush sync under normal load
const OBJECTIVE_SNAPSHOT_TICK_STRIDE_HIGH_LOAD = 8; // 400ms (2.5 Hz) staggered clean sync at 150+ active rooms (instant 0ms on phase/capture/telegraph!)
const DRAFT_CHECK_INTERVAL_MS = 250; // 4 Hz draft timeout & bot-vote checks
const COMBAT_RELAY_MIN_INTERVAL_LOW_LOAD_MS = 28; // <= 35 Hz continuous movement under normal load (< 120 active rooms)
const COMBAT_RELAY_MIN_INTERVAL_MID_LOAD_MS = 55; // ~18 Hz continuous movement at 120-219 active rooms
const COMBAT_RELAY_MIN_INTERVAL_HIGH_LOAD_MS = 135; // ~7 Hz smooth client-interpolated locomotion at 220+ active rooms (1,000+ CCU); ALL hits/skills/ults/dashes/jumps/guards stay 0ms!
const PRESENCE_BROADCAST_DEBOUNCE_MS = 2_500;
const HEARTBEAT_INTERVAL_MS = 30_000;
const STALE_ROOM_TTL_MS = 10 * 60 * 1000;
const UNAUTH_SOCKET_TIMEOUT_MS = 60_000;
const SQUAD_AUTO_FILL_SECONDS = 5;
/** A 5v5 waiting room looks for people this long, then free seats become [BOT]s. */
const MOBA_ROOM_FILL_SECONDS = Math.max(1, Number(process.env.MOBA_ROOM_FILL_SECONDS) || 8);
const roomFillSeconds = (mode: OnlineQueueMode): number =>
  mode === 'RANKED_3V3' ? MOBA_ROOM_FILL_SECONDS : SQUAD_AUTO_FILL_SECONDS;
const SHIP_DRAFT_DURATION_SECONDS = 60;
const MAX_VOICE_SDP_CHARS = 24_000;
const MAX_VOICE_CANDIDATE_CHARS = 4_096;
const VOICE_SIGNAL_WINDOW_MS = 5_000;
const VOICE_SIGNAL_MAX_PER_WINDOW = 60;
const BUF_WS_PONG_PREFIX = Buffer.from('{"type":"ws_pong","t":', 'ascii');
const SAFE_ASCII_JSON_RE = /^[\x20-\x21\x23-\x5B\x5D-\x7E]+$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const PURE_ASCII_RE = /^[\x00-\x7F]*$/;
/** The packets that bring a player into an online match or a room. */
const GUEST_CLOSED_PACKETS: ReadonlySet<string> = new Set([
  'queue_join',
  'room_create_private',
  'CREATE_SQUAD_ROOM',
  'squad_room_create',
  'room_join_private',
  'JOIN_SQUAD_ROOM',
  'squad_room_join',
]);
const VALID_FIGHTER_ID_SET: ReadonlySet<string> = new Set<string>(ALL_FIGHTER_IDS);

// Reusable single-threaded scratch record for zero-allocation ASCII `combat_input` movement parsing
const FAST_COMBAT_SCRATCH = {
  x: 0,
  y: 0,
  z: 0,
  facingYaw: 0,
  state: 'idle',
  formIndex: 0,
  skillEnergy: 0,
  rage: 0,
  _num: 0,
};

function parseFastAsciiNumber(buf: Buffer, pos: number, len: number): number {
  let neg = false;
  let c = buf[pos];
  if (c === 0x2d) {
    neg = true;
    pos += 1;
    if (pos >= len) return -1;
    c = buf[pos];
  }
  if (c < 0x30 || c > 0x39) return -1;
  let val = 0;
  while (pos < len) {
    c = buf[pos];
    if (c >= 0x30 && c <= 0x39) {
      val = val * 10 + (c - 0x30);
      pos += 1;
    } else {
      break;
    }
  }
  if (pos < len && buf[pos] === 0x2e) {
    pos += 1;
    let frac = 0;
    let div = 1;
    let hasDigits = false;
    while (pos < len) {
      c = buf[pos];
      if (c >= 0x30 && c <= 0x39) {
        frac = frac * 10 + (c - 0x30);
        div *= 10;
        hasDigits = true;
        pos += 1;
      } else {
        break;
      }
    }
    if (!hasDigits) return -1;
    val += frac / div;
  }
  if (pos < len && (buf[pos] === 0x65 || buf[pos] === 0x45)) return -1; // scientific notation -> JSON.parse fallback
  FAST_COMBAT_SCRATCH._num = neg ? -val : val;
  return pos;
}

/**
 * Zero-allocation, zero-`JSON.parse` ASCII Buffer parser for pure-movement `combat_input` frames.
 * Any packet with `attackEvent`, `ultimateCast`, `ultimateDodged`, `reviveTargetUid`, non-ASCII,
 * escapes, whitespace variations, or unknown keys returns `false` and falls back to `JSON.parse`.
 */
function tryFastParseCombatMovement(buf: Buffer): boolean {
  const len = buf.length;
  if (len < 30 || len >= 240) return false;
  // Exact 22-byte prefix check: {"type":"combat_input"
  if (
    buf[0] !== 0x7b ||
    buf[1] !== 0x22 ||
    buf[2] !== 0x74 ||
    buf[3] !== 0x79 ||
    buf[4] !== 0x70 ||
    buf[5] !== 0x65 ||
    buf[6] !== 0x22 ||
    buf[7] !== 0x3a ||
    buf[8] !== 0x22 ||
    buf[9] !== 0x63 ||
    buf[10] !== 0x6f ||
    buf[11] !== 0x6d ||
    buf[12] !== 0x62 ||
    buf[13] !== 0x61 ||
    buf[14] !== 0x74 ||
    buf[15] !== 0x5f ||
    buf[16] !== 0x69 ||
    buf[17] !== 0x6e ||
    buf[18] !== 0x70 ||
    buf[19] !== 0x75 ||
    buf[20] !== 0x74 ||
    buf[21] !== 0x22
  ) {
    return false;
  }

  FAST_COMBAT_SCRATCH.x = 0;
  FAST_COMBAT_SCRATCH.y = 0;
  FAST_COMBAT_SCRATCH.z = 0;
  FAST_COMBAT_SCRATCH.facingYaw = 0;
  FAST_COMBAT_SCRATCH.state = 'idle';
  FAST_COMBAT_SCRATCH.formIndex = 0;
  FAST_COMBAT_SCRATCH.skillEnergy = 0;
  FAST_COMBAT_SCRATCH.rage = 0;

  let pos = 22;
  while (pos < len) {
    const ch = buf[pos];
    if (ch === 0x7d) return pos === len - 1; // }
    if (ch !== 0x2c) return false; // ,
    pos += 1;
    if (pos >= len || buf[pos] !== 0x22) return false; // "
    const kStart = ++pos;
    while (pos < len && buf[pos] !== 0x22) {
      const b = buf[pos];
      if (b >= 0x80 || b === 0x5c) return false;
      pos += 1;
    }
    const kLen = pos - kStart;
    if (pos + 2 >= len || buf[pos + 1] !== 0x3a) return false; // ":
    pos += 2;
    const k0 = buf[kStart];

    if (kLen === 1) {
      const next = parseFastAsciiNumber(buf, pos, len);
      if (next < 0) return false;
      if (k0 === 0x78) FAST_COMBAT_SCRATCH.x = FAST_COMBAT_SCRATCH._num;
      else if (k0 === 0x79) FAST_COMBAT_SCRATCH.y = FAST_COMBAT_SCRATCH._num;
      else if (k0 === 0x7a) FAST_COMBAT_SCRATCH.z = FAST_COMBAT_SCRATCH._num;
      else return false;
      pos = next;
    } else if (k0 === 0x73 && kLen === 3 && buf[kStart + 1] === 0x65 && buf[kStart + 2] === 0x71) {
      // seq
      const next = parseFastAsciiNumber(buf, pos, len);
      if (next < 0) return false;
      pos = next;
    } else if (
      k0 === 0x73 &&
      kLen === 5 &&
      buf[kStart + 1] === 0x74 &&
      buf[kStart + 2] === 0x61 &&
      buf[kStart + 3] === 0x74 &&
      buf[kStart + 4] === 0x65
    ) {
      // state
      if (buf[pos] !== 0x22) return false;
      const sStart = ++pos;
      while (pos < len && buf[pos] !== 0x22) {
        const b = buf[pos];
        if (b >= 0x80 || b === 0x5c) return false;
        pos += 1;
      }
      if (pos >= len) return false;
      const sLen = pos - sStart;
      pos += 1;
      if (sLen === 0) {
        FAST_COMBAT_SCRATCH.state = 'idle';
      } else {
        const s0 = buf[sStart];
        if (
          sLen === 4 &&
          s0 === 0x6d &&
          buf[sStart + 1] === 0x6f &&
          buf[sStart + 2] === 0x76 &&
          buf[sStart + 3] === 0x65
        ) {
          FAST_COMBAT_SCRATCH.state = 'move';
        } else if (sLen === 3 && s0 === 0x72 && buf[sStart + 1] === 0x75 && buf[sStart + 2] === 0x6e) {
          FAST_COMBAT_SCRATCH.state = 'run';
        } else if (
          sLen === 4 &&
          s0 === 0x69 &&
          buf[sStart + 1] === 0x64 &&
          buf[sStart + 2] === 0x6c &&
          buf[sStart + 3] === 0x65
        ) {
          FAST_COMBAT_SCRATCH.state = 'idle';
        } else if (
          sLen === 4 &&
          s0 === 0x77 &&
          buf[sStart + 1] === 0x61 &&
          buf[sStart + 2] === 0x6c &&
          buf[sStart + 3] === 0x6b
        ) {
          FAST_COMBAT_SCRATCH.state = 'walk';
        } else {
          const cappedLen = sLen > 24 ? 24 : sLen;
          FAST_COMBAT_SCRATCH.state = buf.toString('latin1', sStart, sStart + cappedLen);
        }
      }
    } else if (k0 === 0x66 && kLen === 9) {
      // facingYaw or formIndex
      const next = parseFastAsciiNumber(buf, pos, len);
      if (next < 0) return false;
      if (buf[kStart + 1] === 0x61 && buf[kStart + 8] === 0x77) {
        FAST_COMBAT_SCRATCH.facingYaw = FAST_COMBAT_SCRATCH._num;
      } else if (buf[kStart + 1] === 0x6f && buf[kStart + 8] === 0x78) {
        FAST_COMBAT_SCRATCH.formIndex = FAST_COMBAT_SCRATCH._num;
      } else {
        return false;
      }
      pos = next;
    } else if (k0 === 0x73 && kLen === 11 && buf[kStart + 1] === 0x6b && buf[kStart + 10] === 0x79) {
      // skillEnergy
      const next = parseFastAsciiNumber(buf, pos, len);
      if (next < 0) return false;
      FAST_COMBAT_SCRATCH.skillEnergy = FAST_COMBAT_SCRATCH._num;
      pos = next;
    } else if (
      k0 === 0x72 &&
      kLen === 4 &&
      buf[kStart + 1] === 0x61 &&
      buf[kStart + 2] === 0x67 &&
      buf[kStart + 3] === 0x65
    ) {
      // rage
      const next = parseFastAsciiNumber(buf, pos, len);
      if (next < 0) return false;
      FAST_COMBAT_SCRATCH.rage = FAST_COMBAT_SCRATCH._num;
      pos = next;
    } else {
      // attackEvent, ultimateCast, ultimateDodged, reviveTargetUid, etc. -> full JSON.parse path
      return false;
    }
  }
  return false;
}

/**
 * Zero-string-allocation RFC 6455 fast responder for `{"type":"ws_ping","t":<num>}`.
 */
function tryBuildFastWsPongFrame(buf: Buffer): Buffer | null {
  const len = buf.length;
  if (len < 24 || len > 48) return null;
  // Check exact 22-byte prefix: {"type":"ws_ping","t": and trailing }
  if (
    buf[len - 1] !== 0x7d ||
    buf[0] !== 0x7b ||
    buf[1] !== 0x22 ||
    buf[2] !== 0x74 ||
    buf[3] !== 0x79 ||
    buf[4] !== 0x70 ||
    buf[5] !== 0x65 ||
    buf[6] !== 0x22 ||
    buf[7] !== 0x3a ||
    buf[8] !== 0x22 ||
    buf[9] !== 0x77 ||
    buf[10] !== 0x73 ||
    buf[11] !== 0x5f ||
    buf[12] !== 0x70 ||
    buf[13] !== 0x69 ||
    buf[14] !== 0x6e ||
    buf[15] !== 0x67 ||
    buf[16] !== 0x22 ||
    buf[17] !== 0x2c ||
    buf[18] !== 0x22 ||
    buf[19] !== 0x74 ||
    buf[20] !== 0x22 ||
    buf[21] !== 0x3a
  ) {
    return null;
  }
  // Validate numeric payload bytes [22 .. len - 2]
  let sawDigit = false;
  for (let i = 22; i < len - 1; i++) {
    const b = buf[i];
    if (b >= 0x30 && b <= 0x39) {
      sawDigit = true;
    } else if (b !== 0x2e && b !== 0x2d) {
      return null;
    }
  }
  if (!sawDigit) return null;
  const frame = Buffer.allocUnsafe(2 + len);
  frame[0] = 0x81;
  frame[1] = len;
  BUF_WS_PONG_PREFIX.copy(frame, 2, 0, 22);
  buf.copy(frame, 24, 22, len);
  return frame;
}

const COMMON_COMBAT_STATE_JSON = new Map<string, string>(
  [
    'idle',
    'move',
    'run',
    'walk',
    'attack',
    'attack_light',
    'attack_heavy',
    'light',
    'heavy',
    'skill1',
    'skill2',
    'skill_1',
    'skill_2',
    'custom_skill',
    'ultimate',
    'dash',
    'air_dash',
    'jump',
    'double_jump',
    'guard',
    'parry',
    'transform',
    'awaken',
    'hitstun',
    'knockdown',
    'ko',
  ].map((s) => [s, JSON.stringify(s)])
);

const DISCRETE_COMBAT_STATES: ReadonlySet<string> = new Set([
  'attack',
  'attack_light',
  'attack_heavy',
  'light',
  'heavy',
  'skill1',
  'skill2',
  'skill_1',
  'skill_2',
  'custom_skill',
  'ultimate',
  'dash',
  'air_dash',
  'jump',
  'double_jump',
  'guard',
  'parry',
  'transform',
  'awaken',
  'hitstun',
  'knockdown',
  'ko',
]);

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function isDiscreteCombatState(state: string): boolean {
  if (state === 'move' || state === 'run' || state === 'walk' || state === 'idle') return false;
  return (
    DISCRETE_COMBAT_STATES.has(state) ||
    state.startsWith('skill') ||
    state.startsWith('attack')
  );
}

export const SEED_AMBIENT_ONLINE_UIDS: ReadonlySet<string> = new Set([
  'legend_sun_nika',
  'legend_king_hell',
  'legend_surgeon_zero',
  'legend_ifrit_vance',
]);

let hubMetricsProvider: () => OnlineHubMetrics = () => ({
  connectedSockets: 0,
  activeRooms: 0,
  matchmakingQueueSize: 0,
});

let userPresenceProvider: (uid: string) => {
  presence: FriendPresenceStatus;
  roomCode: string | null;
} = (uid: string) => {
  if (SEED_AMBIENT_ONLINE_UIDS.has(uid)) {
    return {
      presence: uid === 'legend_ifrit_vance' ? 'ONLINE_QUEUE' : 'ONLINE_LOBBY',
      roomCode: null,
    };
  }
  return { presence: 'OFFLINE', roomCode: null };
};

let onlineAuthenticatedUidsProvider: () => string[] = () => [];

let sendRoomInviteProvider: (
  targetUid: string,
  invite: RoomInvitePayload
) => { deliveredOnline: boolean } = () => ({ deliveredOnline: false });

let squadRoomApiBridge: {
  getStateForUser: (uid: string) => SquadRoomStatePayload | null;
  getStateByCode: (roomCode: string) => SquadRoomStatePayload | null;
  createForUser: (
    uid: string,
    opts?: {
      mode?: OnlineQueueMode;
      fighterId?: FighterId;
      squadIds?: [FighterId, FighterId, FighterId];
      skinId?: string;
    }
  ) => SquadRoomStatePayload;
  joinForUser: (
    uid: string,
    roomCode: string,
    opts?: {
      fighterId?: FighterId;
      squadIds?: [FighterId, FighterId, FighterId];
      skinId?: string;
    }
  ) => SquadRoomStatePayload;
  startQueueForUser: (
    uid: string,
    opts?: { roomCode?: string; autoFill?: boolean }
  ) => SquadRoomStatePayload;
  voteShipForUser: (
    uid: string,
    shipId: string,
    roomCode?: string
  ) => SquadRoomStatePayload;
  sendShipChatForUser: (
    uid: string,
    text: string,
    suggestedShipId?: string | null,
    roomCode?: string
  ) => SquadRoomStatePayload;
  leaveForUser: (uid: string) => { ok: true };
} | null = null;

export function getOnlineMetrics(): OnlineHubMetrics {
  return hubMetricsProvider();
}

export function getUserPresenceSnapshot(uid: string): {
  presence: FriendPresenceStatus;
  roomCode: string | null;
} {
  return userPresenceProvider(uid);
}

let matchOfUserProvider: (uid: string) => boolean = () => false;
/** Whether a draft or a match of this person is still running, also while their page is closed. */
export function hasRunningMatch(uid: string): boolean {
  return matchOfUserProvider(uid);
}

export function getAllOnlineAuthenticatedUids(): string[] {
  return onlineAuthenticatedUidsProvider();
}

export function sendRoomInviteToUser(
  targetUid: string,
  invite: RoomInvitePayload
): { deliveredOnline: boolean } {
  return sendRoomInviteProvider(targetUid, invite);
}

export function getSquadRoomMaxMembers(mode: OnlineQueueMode): 2 | 3 | 5 {
  switch (mode) {
    case 'RANKED_1V1_TEAM_RELAY':
    case 'COOP_BOSS_RAID':
      return 3;
    case 'RANKED_3V3':
      return 5;
    case 'TREASURE_RUSH_2V2':
    case 'RANKED_1V1':
    default:
      return 2;
  }
}

export function getSquadRoomStateForUser(uid: string): SquadRoomStatePayload | null {
  return squadRoomApiBridge ? squadRoomApiBridge.getStateForUser(uid) : null;
}

export function getSquadRoomStateByCode(roomCode: string): SquadRoomStatePayload | null {
  return squadRoomApiBridge ? squadRoomApiBridge.getStateByCode(roomCode) : null;
}

export function createSquadRoomForUser(
  uid: string,
  opts?: {
    mode?: OnlineQueueMode;
    fighterId?: FighterId;
    squadIds?: [FighterId, FighterId, FighterId];
    skinId?: string;
  }
): SquadRoomStatePayload {
  if (!squadRoomApiBridge) {
    throw new Error('Máy chủ ghép phòng đang khởi tạo, vui lòng thử lại sau giây lát.');
  }
  return squadRoomApiBridge.createForUser(uid, opts);
}

export function joinSquadRoomForUser(
  uid: string,
  roomCode: string,
  opts?: {
    fighterId?: FighterId;
    squadIds?: [FighterId, FighterId, FighterId];
    skinId?: string;
  }
): SquadRoomStatePayload {
  if (!squadRoomApiBridge) {
    throw new Error('Máy chủ ghép phòng đang khởi tạo, vui lòng thử lại sau giây lát.');
  }
  return squadRoomApiBridge.joinForUser(uid, roomCode, opts);
}

export function startSquadRoomQueueForUser(
  uid: string,
  opts?: { roomCode?: string; autoFill?: boolean }
): SquadRoomStatePayload {
  if (!squadRoomApiBridge) {
    throw new Error('Máy chủ ghép phòng đang khởi tạo, vui lòng thử lại sau giây lát.');
  }
  return squadRoomApiBridge.startQueueForUser(uid, opts);
}

export function leaveSquadRoomForUser(uid: string): { ok: true } {
  if (!squadRoomApiBridge) return { ok: true };
  return squadRoomApiBridge.leaveForUser(uid);
}

export function voteSquadRoomShipForUser(
  uid: string,
  shipId: string,
  roomCode?: string
): SquadRoomStatePayload {
  if (!squadRoomApiBridge) {
    throw new Error('Máy chủ ghép phòng đang khởi tạo, vui lòng thử lại sau giây lát.');
  }
  return squadRoomApiBridge.voteShipForUser(uid, shipId, roomCode);
}

export function sendSquadRoomShipChatForUser(
  uid: string,
  text: string,
  suggestedShipId?: string | null,
  roomCode?: string
): SquadRoomStatePayload {
  if (!squadRoomApiBridge) {
    throw new Error('Máy chủ ghép phòng đang khởi tạo, vui lòng thử lại sau giây lát.');
  }
  return squadRoomApiBridge.sendShipChatForUser(uid, text, suggestedShipId, roomCode);
}

const STAGES = ['onigashima', 'marineford', 'grandline', 'dressrosa', 'shibuya_neo'];
const VALID_STAGE_SET: ReadonlySet<string> = new Set(STAGES);
const ALL_QUEUE_MODES: readonly OnlineQueueMode[] = [
  'RANKED_1V1',
  'RANKED_1V1_TEAM_RELAY',
  'RANKED_3V3',
  'COOP_BOSS_RAID',
  'TREASURE_RUSH_2V2',
];
const VALID_QUEUE_MODE_SET: ReadonlySet<string> = new Set(ALL_QUEUE_MODES);

function getWaitingRoomSeatBlueprint(
  mode: OnlineQueueMode
): ReadonlyArray<{ slot: MatchSlot; team: 1 | 2; roleLabelVi: string }> {
  switch (mode) {
    case 'RANKED_1V1':
      return [
        { slot: 1, team: 1, roleLabelVi: 'Ghế #1 · Chủ Phòng (1v1)' },
        { slot: 2, team: 2, roleLabelVi: 'Ghế #2 · Đối Thủ 1v1' },
      ];
    case 'RANKED_1V1_TEAM_RELAY':
      return [
        { slot: 1, team: 1, roleLabelVi: 'Ghế #1 · Chủ Phòng (Luân Phiên)' },
        { slot: 2, team: 1, roleLabelVi: 'Ghế #2 · Đồng Đội #2' },
        { slot: 3, team: 1, roleLabelVi: 'Ghế #3 · Đồng Đội #3' },
      ];
    case 'TREASURE_RUSH_2V2':
      return [
        { slot: 1, team: 1, roleLabelVi: 'Ghế #1 · Đội Trưởng (2v2)' },
        { slot: 2, team: 1, roleLabelVi: 'Ghế #2 · Đồng Đội Kho Báu' },
      ];
    case 'RANKED_3V3':
      return [
        { slot: 1, team: 1, roleLabelVi: 'Ghế #1 · Đội Trưởng 5v5' },
        { slot: 2, team: 1, roleLabelVi: 'Ghế #2 · Đồng Đội 5v5' },
        { slot: 3, team: 1, roleLabelVi: 'Ghế #3 · Đồng Đội 5v5' },
        { slot: 4, team: 1, roleLabelVi: 'Ghế #4 · Đồng Đội 5v5' },
        { slot: 5, team: 1, roleLabelVi: 'Ghế #5 · Đồng Đội 5v5' },
      ];
    case 'COOP_BOSS_RAID':
    default:
      return [
        { slot: 1, team: 1, roleLabelVi: 'Ghế #1 · Thuyền Trưởng Raid' },
        { slot: 2, team: 1, roleLabelVi: 'Ghế #2 · Đồng Minh Săn Boss' },
        { slot: 3, team: 1, roleLabelVi: 'Ghế #3 · Đồng Minh Săn Boss' },
      ];
  }
}

function getModeSlotBlueprint(
  mode: OnlineQueueMode
): ReadonlyArray<{ slot: MatchSlot; team: 1 | 2 }> {
  switch (mode) {
    case 'TREASURE_RUSH_2V2':
      return [
        { slot: 1, team: 1 },
        { slot: 2, team: 1 },
        { slot: 3, team: 2 },
        { slot: 4, team: 2 },
      ];
    case 'COOP_BOSS_RAID':
      return [
        { slot: 1, team: 1 },
        { slot: 2, team: 1 },
        { slot: 3, team: 1 },
      ];
    case 'RANKED_3V3':
      return Array.from({ length: 10 }, (_, i) => ({
        slot: (i + 1) as MatchSlot, team: i < 5 ? 1 as const : 2 as const,
      }));
    case 'RANKED_1V1_TEAM_RELAY':
      return [
        { slot: 1, team: 1 },
        { slot: 2, team: 1 },
        { slot: 3, team: 1 },
        { slot: 4, team: 2 },
        { slot: 5, team: 2 },
        { slot: 6, team: 2 },
      ];
    case 'RANKED_1V1':
    default:
      return [
        { slot: 1, team: 1 },
        { slot: 2, team: 2 },
      ];
  }
}

function computeSpawnX(slot: MatchSlot, team: 1 | 2): number {
  if (team === 1) {
    return -6 - (slot - 1) * 2;
  }
  return 6 + Math.max(0, slot - 4) * 2;
}

interface WsInternalSocket {
  writable?: boolean;
  destroyed?: boolean;
  writableLength?: number;
  write: (chunk: Buffer) => boolean;
  cork?: () => void;
  uncork?: () => void;
  setNoDelay?: (noDelay?: boolean) => void;
  setKeepAlive?: (enable?: boolean, initialDelay?: number) => void;
}

/**
 * Corks every live socket of a room so all frames written during one tick (events + snapshot)
 * leave as a single TCP write per client instead of one segment per packet (noDelay is on).
 * Pair with uncorkSockets() in a finally block.
 */
function corkRoomSockets(participants: ReadonlyArray<{ isBot?: boolean; client?: { ws: WebSocket } | null }>, out: WsInternalSocket[]): WsInternalSocket[] {
  out.length = 0;
  for (let i = 0; i < participants.length; i++) {
    const p = participants[i];
    if (p.isBot) continue;
    const sock = (p.client?.ws as WsWithInternals | undefined)?._socket;
    if (!sock || sock.destroyed || !sock.writable || !sock.cork || !sock.uncork || out.includes(sock)) continue;
    sock.cork();
    out.push(sock);
  }
  return out;
}

function uncorkSockets(socks: WsInternalSocket[]): void {
  for (let i = 0; i < socks.length; i++) {
    try {
      socks[i].uncork?.();
    } catch {
      // socket closed mid-tick
    }
  }
  socks.length = 0;
}

interface WsWithInternals extends WebSocket {
  _socket?: WsInternalSocket;
  _sender?: { _state: number; _queue: unknown[] };
}

/**
 * Encodes a single RFC 6455 unmasked FIN=1 text frame Buffer (`0x81 + len + payload`).
 * Eliminates ws Sender's per-packet `cork() + write(header) + write(payload) + uncork()` (`writev`) overhead
 * and lets multi-recipient room broadcasts reuse ONE pre-framed Buffer across every socket!
 */
function encodeWsTextFrame(text: string, isPureAscii = false): Buffer {
  const byteLen = isPureAscii ? text.length : Buffer.byteLength(text, 'utf8');
  let offset = 2;
  if (byteLen >= 65_536) offset = 10;
  else if (byteLen >= 126) offset = 4;
  const frame = Buffer.allocUnsafe(offset + byteLen);
  frame[0] = 0x81;
  if (offset === 2) {
    frame[1] = byteLen;
  } else if (offset === 4) {
    frame[1] = 126;
    frame[2] = (byteLen >>> 8) & 0xff;
    frame[3] = byteLen & 0xff;
  } else {
    frame[1] = 127;
    frame[2] = 0;
    frame[3] = 0;
    frame[4] = 0;
    frame[5] = 0;
    frame[6] = (byteLen >>> 24) & 0xff;
    frame[7] = (byteLen >>> 16) & 0xff;
    frame[8] = (byteLen >>> 8) & 0xff;
    frame[9] = byteLen & 0xff;
  }
  if (isPureAscii) {
    frame.write(text, offset, 'latin1');
  } else {
    frame.write(text, offset, 'utf8');
  }
  return frame;
}

function isSocketReceptiveFast(ws: WebSocket, maxBuffered: number): boolean {
  if (ws.readyState !== WebSocket.OPEN) return false;
  const internal = ws as WsWithInternals;
  const sock = internal._socket;
  if (sock && !sock.destroyed && sock.writable && internal._sender?._state === 0 && internal._sender._queue.length === 0) {
    return (sock.writableLength ?? 0) < maxBuffered;
  }
  return ws.bufferedAmount < maxBuffered;
}

function writePreFramedToSocket(
  ws: WebSocket,
  frame: Buffer,
  fallbackText: string,
  maxBuffered: number
): boolean {
  if (ws.readyState !== WebSocket.OPEN) return false;
  const internal = ws as WsWithInternals;
  const sock = internal._socket;
  if (
    sock &&
    sock.writable &&
    !sock.destroyed &&
    internal._sender &&
    internal._sender._state === 0 &&
    internal._sender._queue.length === 0
  ) {
    if ((sock.writableLength ?? 0) >= maxBuffered) return false;
    sock.write(frame);
    hubTelemetry.outboundPackets += 1;
    hubTelemetry.outboundBytes += frame.length;
    return true;
  }
  if (ws.bufferedAmount >= maxBuffered) return false;
  const textToSend =
    fallbackText.length > 0
      ? fallbackText
      : frame.toString('utf8', frame[1] < 126 ? 2 : frame[1] === 126 ? 4 : 10);
  ws.send(textToSend);
  hubTelemetry.outboundPackets += 1;
  hubTelemetry.outboundBytes += frame.length;
  return true;
}

function sendEncoded(ws: WebSocket, encoded: string, volatile = false, isPureAscii = false): void {
  const maxBuffered = volatile ? VOLATILE_MAX_BUFFERED : CRITICAL_MAX_BUFFERED;
  if (!isSocketReceptiveFast(ws, maxBuffered)) return;
  const frame = encodeWsTextFrame(encoded, isPureAscii);
  writePreFramedToSocket(ws, frame, encoded, maxBuffered);
}

function sendPacket(ws: WebSocket, packet: ServerWsPacket | Record<string, unknown>, volatile = false): void {
  const maxBuffered = volatile ? VOLATILE_MAX_BUFFERED : CRITICAL_MAX_BUFFERED;
  if (!isSocketReceptiveFast(ws, maxBuffered)) return;
  const encoded = JSON.stringify(packet);
  const frame = encodeWsTextFrame(encoded, false);
  writePreFramedToSocket(ws, frame, encoded, maxBuffered);
}

// Pooled 4 KB cryptographic entropy ring buffer (1 getrandom(2) syscall per 800 room codes instead of per-room!)
const ENTROPY_POOL_SIZE = 4096;
let entropyPool = crypto.randomBytes(ENTROPY_POOL_SIZE);
let entropyOffset = 0;
let ephemeralIdSeq = 0;

function nextCryptoByte(): number {
  if (entropyOffset >= ENTROPY_POOL_SIZE) {
    entropyPool = crypto.randomBytes(ENTROPY_POOL_SIZE);
    entropyOffset = 0;
  }
  return entropyPool[entropyOffset++];
}

function nextFastRandomInt(min: number, maxExclusive: number): number {
  const span = maxExclusive - min;
  if (span <= 1) return min;
  return min + (nextCryptoByte() % span);
}

function nextEphemeralId(prefix: string): string {
  ephemeralIdSeq = (ephemeralIdSeq + 1) & 0x7fffffff;
  return `${prefix}_${ephemeralIdSeq.toString(36)}_${nextCryptoByte().toString(16)}`;
}

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function generateRoomCode(): string {
  return (
    ROOM_CODE_CHARS[nextCryptoByte() & 31] +
    ROOM_CODE_CHARS[nextCryptoByte() & 31] +
    ROOM_CODE_CHARS[nextCryptoByte() & 31] +
    ROOM_CODE_CHARS[nextCryptoByte() & 31] +
    ROOM_CODE_CHARS[nextCryptoByte() & 31]
  );
}

function parseSquadIds(
  raw: unknown,
  fallbackLead: FighterId
): [FighterId, FighterId, FighterId] {
  if (Array.isArray(raw) && raw.length >= 3) {
    const s0 = VALID_FIGHTER_ID_SET.has(raw[0] as string)
      ? (raw[0] as FighterId)
      : fallbackLead;
    const s1 = VALID_FIGHTER_ID_SET.has(raw[1] as string) ? (raw[1] as FighterId) : 'zoro';
    const s2 = VALID_FIGHTER_ID_SET.has(raw[2] as string) ? (raw[2] as FighterId) : 'sanji';
    return [s0, s1, s2];
  }
  return [fallbackLead, 'zoro', 'sanji'];
}

function normalizeUniqueSquadIds(
  raw: unknown,
  fallbackLead: FighterId
): [FighterId, FighterId, FighterId] {
  const safeLead = VALID_FIGHTER_ID_SET.has(fallbackLead) ? fallbackLead : 'luffy';
  const picked: FighterId[] = [];
  const pushUnique = (cand: unknown) => {
    if (
      typeof cand === 'string' &&
      VALID_FIGHTER_ID_SET.has(cand) &&
      !picked.includes(cand as FighterId)
    ) {
      picked.push(cand as FighterId);
    }
  };
  if (Array.isArray(raw)) {
    for (let i = 0; i < raw.length && picked.length < 3; i++) {
      pushUnique(raw[i]);
    }
  }
  pushUnique(safeLead);
  const fallbacks: readonly FighterId[] = [
    'luffy',
    'zoro',
    'sanji',
    'law_surgeon',
    'shanks_crimson',
    'kaido',
  ];
  for (let i = 0; i < fallbacks.length && picked.length < 3; i++) {
    pushUnique(fallbacks[i]);
  }
  return [picked[0], picked[1], picked[2]];
}

const BOT_CANON_TEAM_SHIPS: readonly ShipId[] = [
  'ship_polar_tang',
  'ship_moby_dick',
  'ship_thousand_sunny',
];

/** Chỉ bật khi demo (`npm run dev:demo`). Mặc định 5v5 xếp hạng vẫn cần đủ 10 người thật. */
const DEMO_3V3_BOTS = process.env.DEMO_3V3_BOTS === '1';
const DEMO_3V3_WAIT_MS = 3_000;
/** Ranked 3v3 solo queue falls back to rank-matched [BOT] fill after this wait (RANKED_3V3_BOT_FILL=0 turns it off). */
const RANKED_3V3_BOT_FILL = process.env.RANKED_3V3_BOT_FILL !== '0';
const RANKED_3V3_FILL_WAIT_MS = Math.max(
  3_000,
  Number(process.env.RANKED_3V3_FILL_WAIT_MS) || 30_000
);
const DEMO_BOT_TURN_MS = 1_500;

const cleanChatText = (raw: unknown, max: number): string =>
  String(raw ?? '').replace(/[\r\n\t]+/g, ' ').replace(/[<>]/g, '').trim().slice(0, max);

/** Hero ranks give an early edge in 5v5: of `pool`, the heroes that keep this team level with its foes. */
export function evenRanks(pool: readonly FighterId[], mates: readonly FighterId[], foes: readonly FighterId[]): readonly FighterId[] {
  if (foes.length === 0) return pool;
  const step = (id: FighterId): number => EXCITEMENT_TIER_ORDER.indexOf(FIGHTER_CATALOG[id].tier ?? 'A');
  const sum = (ids: readonly FighterId[]): number => ids.reduce((n, id) => n + step(id), 0);
  const wanted = (sum(foes) / foes.length) * (mates.length + 1) - sum(mates);
  const gap = (id: FighterId): number => Math.abs(step(id) - wanted);
  const best = Math.min(...pool.map(gap));
  return pool.filter((id) => gap(id) <= best + 1);
}

/** A hero for a 5v5 bot: a role its team still lacks, a fitting rank, and a character nobody else in the match has. */
export function pickMobaBotHero(
  mates: readonly FighterId[],
  everyone: readonly FighterId[],
  banned: readonly FighterId[] = [],
  foes: readonly FighterId[] = everyone.filter((id) => !mates.includes(id))
): FighterId {
  const character = (id: FighterId): string => id.split('_')[0];
  const seen = new Set(everyone.map(character));
  const roles = new Set(mates.map(getHeroRole));
  const open = ALL_FIGHTER_IDS.filter(
    (id) => !id.endsWith('_pre_ts') && !banned.includes(id) && !seen.has(character(id))
  );
  const missing = open.filter((id) => !roles.has(getHeroRole(id)));
  const pool = evenRanks(missing.length > 0 ? missing : open, mates, foes);
  return pool[crypto.randomInt(0, pool.length)];
}

function createSmartBotParticipant(
  slot: MatchSlot,
  team: 1 | 2,
  targetBounty: number,
  excludeFighters?: ReadonlySet<FighterId>,
  hero?: FighterId
): RoomParticipant {
  const botPool: FighterId[] = [
    'kaido',
    'shanks_crimson',
    'zoro',
    'sanji',
    'law_surgeon',
    'kizaru_light',
    'akainu_magma',
    'loki_elbaf',
    'garp_fist',
    'roger_king',
  ];
  const availablePool = excludeFighters
    ? botPool.filter((fid) => !excludeFighters.has(fid))
    : botPool;
  const pickPool =
    availablePool.length > 0
      ? availablePool
      : ALL_FIGHTER_IDS.filter((fid) => !excludeFighters?.has(fid));
  const finalPool = pickPool.length > 0 ? pickPool : botPool;
  const fighterId = hero ?? finalPool[crypto.randomInt(0, finalPool.length)];
  const secondCandidates = botPool.filter((fid) => fid !== fighterId);
  const secondId = secondCandidates[crypto.randomInt(0, secondCandidates.length)] ?? 'zoro';
  const thirdCandidates = botPool.filter((fid) => fid !== fighterId && fid !== secondId);
  const thirdId = thirdCandidates[crypto.randomInt(0, thirdCandidates.length)] ?? 'luffy';
  // Only an outfit made for this hero: the entry screen shows its name on the card.
  const skins = ['skin_default', 'skin_wano_crimson', 'skin_azure_cyber', 'skin_void_conqueror'].filter((id) => {
    const skin = SKIN_CATALOG.find((s) => s.id === id);
    return skin && isSkinCompatibleWithFighter(skin, fighterId);
  });
  const skinId = skins[crypto.randomInt(0, skins.length)] ?? 'skin_default';
  const botBounty = Math.max(
    INITIAL_BOUNTY_ELO,
    Math.round(targetBounty * (0.88 + crypto.randomInt(0, 26) / 100))
  );
  const uid = `bot_${crypto.randomUUID().slice(0, 8)}`;
  // Player-style handle, still publicly labeled "[BOT] " (profile.isBot = true as well).
  const username = generateBotName(createRng(hashSeed(uid)));

  // Equip realistic canon ships (Polar Tang, Moby Dick, Thousand Sunny) for 2v2 / 3v3 bot teammates & rivals
  let primaryBotShip: ShipId;
  if (fighterId === 'law_surgeon') {
    primaryBotShip = 'ship_polar_tang';
  } else if (fighterId === 'zoro' || fighterId === 'sanji') {
    primaryBotShip = 'ship_thousand_sunny';
  } else {
    primaryBotShip = BOT_CANON_TEAM_SHIPS[crypto.randomInt(0, BOT_CANON_TEAM_SHIPS.length)];
  }
  const secondaryBotShip =
    BOT_CANON_TEAM_SHIPS[(BOT_CANON_TEAM_SHIPS.indexOf(primaryBotShip) + 1) % BOT_CANON_TEAM_SHIPS.length];
  const botShipLevel = clampShipLevel(
    botBounty >= 1_200_000_000
      ? 7 + crypto.randomInt(0, 3)
      : botBounty >= 300_000_000
        ? 4 + crypto.randomInt(0, 4)
        : 2 + crypto.randomInt(0, 3)
  );
  const ownedShips: string[] = Array.from(
    new Set<string>([DEFAULT_STARTER_SHIP_ID, primaryBotShip, secondaryBotShip])
  );
  const shipLevels: Record<string, number> = {
    [DEFAULT_STARTER_SHIP_ID]: Math.max(1, botShipLevel - 1),
    [primaryBotShip]: botShipLevel,
    [secondaryBotShip]: Math.max(1, botShipLevel - 1),
  };

  const profile: PlayerPublicSummary = {
    uid,
    username,
    bountyElo: botBounty,
    rankTier: calculateBountyRankTier(botBounty),
    wins: 18 + crypto.randomInt(0, 65),
    matchesPlayed: 35 + crypto.randomInt(0, 90),
    winStreak: crypto.randomInt(0, 4),
    showcaseFighterId: fighterId,
    showcaseSkinId: skinId,
    posterFrameId: botBounty >= 800_000_000 ? 'frame_yonko_crimson' : 'frame_parchment',
    equippedShipId: primaryBotShip,
    equippedShipLevel: botShipLevel,
    isVip: botBounty >= 1_200_000_000,
    isBot: true,
  };

  const spawnX = computeSpawnX(slot, team);
  return {
    uid,
    uidJson: JSON.stringify(uid),
    uidIsAscii: true,
    combatSyncPrefix: '',
    slot,
    team,
    isBot: true,
    client: null,
    profile,
    fighterId,
    squadIds: [fighterId, secondId, thirdId],
    skinId,
    ownedShips,
    shipLevels,
    votedShipId: null,
    draftLocked: true,
    disconnectedAtMs: null,
    lastCombatRelayAtMs: 0,
    actor: {
      uid,
      slot,
      team,
      fighterId,
      skinId,
      x: spawnX,
      y: 0,
      z: 0,
      facingYaw: team === 1 ? Math.PI / 2 : -Math.PI / 2,
      hp: RANKED_FAIR_PLAY_CAPS.normalizedBaseHp,
      maxHp: RANKED_FAIR_PLAY_CAPS.normalizedBaseHp,
      rage: 100,
      skillEnergy: 100,
      formIndex: 0,
      state: 'idle',
      damageDealt: 0,
      maxCombo: 0,
    },
  };
}

/** A bot for one free seat; it never brings a hero that a teammate already has. */
function createSeatBot(
  mode: OnlineQueueMode,
  seat: { slot: MatchSlot; team: 1 | 2 },
  bounty: number,
  seated: readonly RoomParticipant[]
): RoomParticipant {
  const mates = seated.filter((p) => p.team === seat.team).map((p) => p.fighterId);
  const hero =
    mode === 'RANKED_3V3' ? pickMobaBotHero(mates, seated.map((p) => p.fighterId)) : undefined;
  return createSmartBotParticipant(seat.slot, seat.team, bounty, new Set(mates), hero);
}

export function attachRealtimeHub(httpServer: HttpServer, worker?: RegionalWorker): WebSocketServer {
  const nodes = worker ? [] : matchNodes();
  const probeNodes = Object.fromEntries(nodes.map(n => [n.region,n.url]));
  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws',
    perMessageDeflate: false, // Eliminates ~300MB+ zlib state & CPU overhead at 1,000+ CCU
    skipUTF8Validation: true, // ~2.5x faster inbound WS frame decode (every message passes UTF-8 decode + JSON.parse try/catch)
    maxPayload: worker ? 256 * 1024 : MAX_WS_PAYLOAD_BYTES,
  });
  const clients = new Set<ConnectedClient>();
  const clientsByUid = new Map<string, Set<ConnectedClient>>();
  const rooms = new Map<string, ActiveRoom>();
  const activeCombatRooms = new Set<ActiveRoom>();
  /** RANKED_3V3 rooms simulated by the dedicated 30 Hz drift-corrected loop (not the shared 20 Hz loop). */
  let rankedCursor = 0;
  const mobaRooms = new Set<ActiveRoom>();
  let mobaLoop: DriftTimerHandle | null = null;
  const draftRooms = new Set<ActiveRoom>();
  const queuingWaitingRooms = new Set<ActiveRoom>();
  const roomByUserUid = new Map<string, ActiveRoom>();
  matchOfUserProvider = (uid) => {
    const room = roomByUserUid.get(uid);
    return Boolean(room && rooms.has(room.roomCode) && (room.phase === 'DRAFT' || room.phase === 'ACTIVE') && getParticipantByUid(room, uid));
  };
  interface UserVoiceRuntimeState {
    roomCode: string;
    team: 1 | 2;
    inCall: boolean;
    muted: boolean;
    speaking: boolean;
    signalCountWindow: number;
    signalWindowResetAt: number;
  }
  const voiceStateByUid = new Map<string, UserVoiceRuntimeState>();
  let roomTickSeq = 0;
  const queuesByMode: Record<OnlineQueueMode, Set<ConnectedClient>> = {
    RANKED_1V1: new Set(),
    RANKED_1V1_TEAM_RELAY: new Set(),
    RANKED_3V3: new Set(),
    COOP_BOSS_RAID: new Set(),
    TREASURE_RUSH_2V2: new Set(),
  };
  const pendingReadyChecks = new Map<string, PendingReadyCheck>();
  const readyCheckByUid = new Map<string, PendingReadyCheck>();
  const ranked3v3LockUntilByUid = new Map<string, number>();

  const bindClientUid = (client: ConnectedClient, uid: string) => {
    if (client.uid && client.uid !== uid) {
      unbindClientUid(client);
    }
    client.uid = uid;
    let bucket = clientsByUid.get(uid);
    if (!bucket) {
      bucket = new Set<ConnectedClient>();
      clientsByUid.set(uid, bucket);
    }
    bucket.add(client);
  };

  const unbindClientUid = (client: ConnectedClient) => {
    if (!client.uid) return;
    const bucket = clientsByUid.get(client.uid);
    if (bucket) {
      bucket.delete(client);
      if (bucket.size === 0) {
        clientsByUid.delete(client.uid);
      }
    }
  };

  const pickOpenClientForUid = (uid: string): ConnectedClient | null => {
    const bucket = clientsByUid.get(uid);
    if (!bucket) return null;
    for (const c of bucket) {
      if (c.ws.readyState === WebSocket.OPEN) {
        return c;
      }
    }
    return null;
  };

  let presenceTimer: ReturnType<typeof setTimeout> | null = null;
  let lastBroadcastOnlinePlayers = 0;

  // The real number of connected players: this figure is shown in the lobby and on the login page.
  const computeOnlinePlayersCount = (): number => clients.size;

  const countQueuingRoomHumans = (): number => {
    let count = 0;
    for (const r of queuingWaitingRooms) {
      for (let i = 0; i < r.participants.length; i++) {
        if (!r.participants[i].isBot) count += 1;
      }
    }
    return count;
  };

  const getTotalQueuedClients = (): number =>
    queuesByMode.RANKED_1V1.size +
    queuesByMode.RANKED_1V1_TEAM_RELAY.size +
    queuesByMode.RANKED_3V3.size +
    queuesByMode.COOP_BOSS_RAID.size +
    queuesByMode.TREASURE_RUSH_2V2.size +
    countQueuingRoomHumans();

  hubMetricsProvider = () => ({
    connectedSockets: clients.size,
    activeRooms: rooms.size,
    matchmakingQueueSize: getTotalQueuedClients(),
  });

  onlineAuthenticatedUidsProvider = () => {
    const onlineUids: string[] = [];
    for (const [uid, bucket] of clientsByUid) {
      for (const c of bucket) {
        if (c.ws.readyState === WebSocket.OPEN) {
          onlineUids.push(uid);
          break;
        }
      }
    }
    return onlineUids;
  };

  userPresenceProvider = (uid: string) => {
    const bucket = clientsByUid.get(uid);
    if (bucket && bucket.size > 0) {
      let hasOpenSocket = false;
      let isQueued = false;
      let socketRoomCode: string | null = null;
      for (const c of bucket) {
        if (c.ws.readyState === WebSocket.OPEN) {
          hasOpenSocket = true;
          if (c.queuedMode) isQueued = true;
          if (c.roomCode) socketRoomCode = c.roomCode;
        }
      }
      if (hasOpenSocket) {
        const activeRoom =
          roomByUserUid.get(uid) ?? (socketRoomCode ? rooms.get(socketRoomCode) : undefined);
        if (activeRoom && activeRoom.phase !== 'FINISHED') {
          if (activeRoom.phase === 'WAITING_PRIVATE') {
            return {
              presence: activeRoom.isQueuing ? 'ONLINE_QUEUE' : 'ONLINE_ROOM',
              roomCode: activeRoom.roomCode,
            };
          }
          return { presence: 'ONLINE_MATCH', roomCode: null };
        }
        if (isQueued) {
          return { presence: 'ONLINE_QUEUE', roomCode: null };
        }
        return { presence: 'ONLINE_LOBBY', roomCode: null };
      }
    }

    if (SEED_AMBIENT_ONLINE_UIDS.has(uid)) {
      const seedUser = liveOpsStore.getSnapshot().users[uid];
      if (seedUser && seedUser.ipHash === 'seed') {
        const seedRoom = roomByUserUid.get(uid);
        if (seedRoom && seedRoom.phase !== 'FINISHED') {
          if (seedRoom.phase === 'WAITING_PRIVATE') {
            return { presence: 'ONLINE_ROOM', roomCode: seedRoom.roomCode };
          }
          return { presence: 'ONLINE_MATCH', roomCode: null };
        }
        return {
          presence: uid === 'legend_ifrit_vance' ? 'ONLINE_QUEUE' : 'ONLINE_LOBBY',
          roomCode: null,
        };
      }
    }

    return { presence: 'OFFLINE', roomCode: null };
  };

  const enqueueClient = (client: ConnectedClient, mode: OnlineQueueMode, nowMs: number) => {
    if (client.queuedMode) {
      queuesByMode[client.queuedMode].delete(client);
    }
    client.queuedMode = mode;
    client.queuedAtMs = nowMs;
    queuesByMode[mode].add(client);
  };

  const dequeueClient = (client: ConnectedClient) => {
    if (client.queuedMode) {
      queuesByMode[client.queuedMode].delete(client);
      client.queuedMode = null;
    }
  };

  const syncRoomBucketIndex = (room: ActiveRoom) => {
    if (room.phase === 'ACTIVE' && !room.regionLink) {
      activeCombatRooms.add(room);
      draftRooms.delete(room);
      queuingWaitingRooms.delete(room);
    } else if (room.phase === 'DRAFT') {
      activeCombatRooms.delete(room);
      draftRooms.add(room);
      queuingWaitingRooms.delete(room);
    } else if (room.phase === 'WAITING_PRIVATE' && room.isQueuing) {
      activeCombatRooms.delete(room);
      draftRooms.delete(room);
      queuingWaitingRooms.add(room);
    } else {
      activeCombatRooms.delete(room);
      draftRooms.delete(room);
      queuingWaitingRooms.delete(room);
    }
  };

  const registerRoom = (room: ActiveRoom) => {
    rooms.set(room.roomCode, room);
    syncRoomBucketIndex(room);
    for (let i = 0; i < room.participants.length; i++) {
      const p = room.participants[i];
      if (!p.isBot) {
        roomByUserUid.set(p.uid, room);
      }
    }
  };

  const deleteRoom = (roomCode: string) => {
    const room = rooms.get(roomCode);
    if (!room) return;
    room.regionLink?.close();
    mobaRooms.delete(room);
    rooms.delete(roomCode);
    activeCombatRooms.delete(room);
    draftRooms.delete(room);
    queuingWaitingRooms.delete(room);
    for (let i = 0; i < room.participants.length; i++) {
      const part: RoomParticipant = room.participants[i];
      if (!part.isBot && voiceStateByUid.get(part.uid)?.roomCode === roomCode) {
        voiceStateByUid.delete(part.uid);
      }
      if (roomByUserUid.get(part.uid) === room) {
        roomByUserUid.delete(part.uid);
      }
      if (part.client && part.client.activeRoom === room) {
        part.client.activeRoom = null;
        part.client.activeParticipant = null;
        if (part.client.roomCode === roomCode) part.client.roomCode = null;
      }
      part.client = null;
    }
    room.participantByUid.clear();
    room.participants.length = 0;
    room.actorRefs.length = 0;
  };

  const schedulePresenceBroadcast = () => {
    if (worker) return;
    if (presenceTimer) return;
    presenceTimer = setTimeout(() => {
      presenceTimer = null;
      const nextCount = computeOnlinePlayersCount();
      if (nextCount === lastBroadcastOnlinePlayers) return;
      lastBroadcastOnlinePlayers = nextCount;
      const encoded = `{"type":"auth_ok","uid":"","onlinePlayers":${nextCount}}`;
      const frame = encodeWsTextFrame(encoded, true);
      for (const c of clients) {
        if (c.uid && !c.roomCode && !c.queuedMode) {
          writePreFramedToSocket(c.ws, frame, encoded, VOLATILE_MAX_BUFFERED);
        }
      }
    }, PRESENCE_BROADCAST_DEBOUNCE_MS);
    presenceTimer.unref();
  };

  const broadcastSentSockets = new Set<WebSocket>();

  const syncRoomParticipantCaches = (room: ActiveRoom) => {
    room.participantByUid.clear();
    const refs: CombatActorNetState[] = new Array(room.participants.length);
    let allAscii = true;
    for (let i = 0; i < room.participants.length; i++) {
      const p = room.participants[i];
      room.participantByUid.set(p.uid, p);
      refs[i] = p.actor;
      p.combatSyncPrefix = `{"type":"combat_sync","roomCode":"${room.roomCode}","senderUid":${p.uidJson},"senderSlot":${p.slot},"senderTeam":${p.team},"x":`;
      if (!p.uidIsAscii) allAscii = false;
      if (p.client) {
        p.client.activeRoom = room;
        p.client.activeParticipant = p;
      }
    }
    room.actorRefs = refs;
    room.allUidsAscii = allAscii;
    room.waitingShipPoolDirty = true;
  };

  const getParticipantByUid = (room: ActiveRoom, uid: string): RoomParticipant | undefined => {
    const cached = room.participantByUid.get(uid);
    if (cached) return cached;
    for (let i = 0; i < room.participants.length; i++) {
      const p = room.participants[i];
      if (p.uid === uid) {
        room.participantByUid.set(uid, p);
        return p;
      }
    }
    return undefined;
  };

  const findFirstEnemyParticipant = (
    room: ActiveRoom,
    team: 1 | 2
  ): RoomParticipant | undefined => {
    for (let i = 0; i < room.participants.length; i++) {
      const p = room.participants[i];
      if (p.team !== team) return p;
    }
    return undefined;
  };

  const getActiveRelaySlot = (relay: RelayBattleNetState, team: 1 | 2): MatchSlot =>
    team === 1 ? relay.team1ActiveSlot : relay.team2ActiveSlot;

  const setActiveRelaySlot = (
    relay: RelayBattleNetState,
    team: 1 | 2,
    slot: MatchSlot
  ): void => {
    if (team === 1) {
      relay.team1ActiveSlot = slot;
    } else {
      relay.team2ActiveSlot = slot;
    }
  };

  const findActiveEnemyParticipant = (
    room: ActiveRoom,
    atkTeam: 1 | 2
  ): RoomParticipant | undefined => {
    if (room.relayState && room.mode === 'RANKED_1V1_TEAM_RELAY') {
      const enemyTeam: 1 | 2 = atkTeam === 1 ? 2 : 1;
      const activeSlot = getActiveRelaySlot(room.relayState, enemyTeam);
      const found = room.participants.find(
        (other) => other.team === enemyTeam && other.slot === activeSlot
      );
      if (found) return found;
    }
    return findFirstEnemyParticipant(room, atkTeam);
  };

  const deduplicateTeamFighters = (room: ActiveRoom): void => {
    if (room.mode !== 'RANKED_1V1_TEAM_RELAY') return;
    const dbUsers = liveOpsStore.getSnapshot().users;
    for (const team of [1, 2] as const) {
      const teamParts = room.participants
        .filter((p) => p.team === team)
        .sort((a, b) => Number(a.isBot) - Number(b.isBot) || a.slot - b.slot);
      const used = new Set<FighterId>();
      for (let i = 0; i < teamParts.length; i++) {
        const p = teamParts[i];
        if (!used.has(p.fighterId)) {
          used.add(p.fighterId);
          continue;
        }
        const user = !p.isBot ? dbUsers[p.uid] : undefined;
        const pool = ALL_FIGHTER_IDS.filter(
          (fid) =>
            !used.has(fid) &&
            (!user || isFighterPlayableByUser(user, fid))
        );
        const fallbackPool =
          pool.length > 0 ? pool : ALL_FIGHTER_IDS.filter((fid) => !used.has(fid));
        const nextFighter = fallbackPool[0] ?? p.fighterId;
        p.fighterId = nextFighter;
        p.actor.fighterId = nextFighter;
        p.squadIds = [nextFighter, nextFighter, nextFighter];
        if (p.isBot) {
          p.profile.showcaseFighterId = nextFighter;
        }
        used.add(nextFighter);
      }
    }
  };

  const broadcastRelayState = (room: ActiveRoom, nowMs = Date.now()): void => {
    if (!room.relayState) return;
    room.relayState.swapCooldownSecByTeam[1] = Math.max(
      0,
      Math.ceil(((room.relaySwapCooldownUntilMs?.[1] ?? 0) - nowMs) / 1000)
    );
    room.relayState.swapCooldownSecByTeam[2] = Math.max(
      0,
      Math.ceil(((room.relaySwapCooldownUntilMs?.[2] ?? 0) - nowMs) / 1000)
    );
    broadcastToRoom(
      room,
      {
        type: 'relay_state',
        roomCode: room.roomCode,
        relay: room.relayState,
      },
      false
    );
  };

  const performRelaySwap = (
    room: ActiveRoom,
    team: 1 | 2,
    targetSlot: MatchSlot,
    reason: 'tag_v' | 'ko_auto',
    nowMs = Date.now()
  ): boolean => {
    const relay = room.relayState;
    if (!relay || room.phase !== 'ACTIVE') return false;
    const outSlot = getActiveRelaySlot(relay, team);
    const outMember = relay.members.find((m) => m.team === team && m.slot === outSlot);
    const inMember = relay.members.find((m) => m.team === team && m.slot === targetSlot);
    if (!inMember || !inMember.alive) return false;

    // A tag cannot transfer charges or evade an unpaid hit. Keep the
    // cooldown with the outgoing fighter even if one client drives a squad.
    const outgoing=room.participants.find(p=>p.team===team &&
      (relay.mode==='RANKED_1V1' || p.slot===outSlot));
    if(outgoing?.passive){
      if(reason==='tag_v' && outgoing.passive.debt && outgoing.passive.discount<1)return false;
      (outgoing.passiveCooldowns??=new Map()).set(outgoing.fighterId,outgoing.passive.readyAt);
      outgoing.passive=undefined;
      outgoing.actor.passive=null;
    }
    if(outgoing){
      outgoing.step=outgoing.charge=undefined;
      outgoing.actor.step=null;
    }
    setActiveRelaySlot(relay, team, targetSlot);
    relay.pendingTagByTeam[team] = null;
    if (relay.pendingTagRequestsByTeam) {
      relay.pendingTagRequestsByTeam[team] = [];
    }
    if (room.relayBotAcceptAtMs) {
      room.relayBotAcceptAtMs[team] = 0;
    }

    room.relaySwapCooldownUntilMs ??= { 1: 0, 2: 0 };
    if (reason === 'tag_v') {
      room.relaySwapCooldownUntilMs[team] = nowMs + 4_000;
      relay.swapCooldownSecByTeam[team] = 4;
    } else {
      room.relaySwapCooldownUntilMs[team] = 0;
      relay.swapCooldownSecByTeam[team] = 0;
    }

    if (relay.mode === 'RANKED_1V1_TEAM_RELAY') {
      const outPart = room.participants.find((p) => p.team === team && p.slot === outSlot);
      const inPart = room.participants.find((p) => p.team === team && p.slot === targetSlot);
      if (outPart && inPart) {
        if (outMember) {
          outMember.hp = Math.max(0, outPart.actor.hp);
          outMember.rage = outPart.actor.rage;
          if (outMember.hp <= 0) outMember.alive = false;
        }
        inPart.actor.x = outPart.actor.x;
        inPart.actor.y = 0;
        inPart.actor.z = outPart.actor.z;
        inPart.actor.facingYaw = outPart.actor.facingYaw;
        inPart.actor.hp = inMember.hp;
        inPart.actor.maxHp = inMember.maxHp;
        inPart.actor.rage = inMember.rage;
        if (inPart.antiCheat) {
          inPart.antiCheat.hasInitialPos = false;
        }
      }
    } else {
      const part = room.participants.find((p) => p.team === team);
      if (part) {
        if (outMember && outMember.slot !== targetSlot) {
          outMember.hp = Math.max(0, part.actor.hp);
          outMember.rage = part.actor.rage;
          if (outMember.hp <= 0) outMember.alive = false;
        }
        part.fighterId = inMember.fighterId;
        part.actor.fighterId = inMember.fighterId;
        part.actor.hp = inMember.hp;
        part.actor.maxHp = inMember.maxHp;
        part.actor.rage = inMember.rage;
        if (part.antiCheat) {
          part.antiCheat.hasInitialPos = false;
        }
      }
    }

    const incoming=room.participants.find(p=>p.team===team &&
      (relay.mode==='RANKED_1V1' || p.slot===targetSlot));
    if(incoming){
      const readyAt=incoming.passiveCooldowns?.get(incoming.fighterId)??0;
      incoming.passive={...createPassive(),readyAt};
      incoming.actor.passive=passiveView(incoming.fighterId,incoming.passive,nowMs);
    }
    relay.lastSwapNotice = {
      team,
      outName: outMember?.username ?? '',
      inName: inMember.username,
      inFighterId: inMember.fighterId,
      reason,
      atMs: nowMs,
    };
    room.snapshotDirty = true;
    broadcastRelayState(room, nowMs);
    return true;
  };

  const handleRelayMemberKo = (
    room: ActiveRoom,
    koParticipant: RoomParticipant,
    attackerTeam: 1 | 2,
    nowMs = Date.now()
  ): void => {
    const relay = room.relayState;
    if (!relay || room.phase !== 'ACTIVE') {
      if (room.mode === 'RANKED_1V1' || room.mode === 'RANKED_3V3') {
        void concludeRoomMatch(room, attackerTeam);
      }
      return;
    }

    const defTeam = koParticipant.team;
    const activeSlot = getActiveRelaySlot(relay, defTeam);
    const koMember =
      relay.members.find((m) => m.team === defTeam && m.slot === activeSlot) ??
      relay.members.find((m) => m.team === defTeam && m.uid === koParticipant.uid);
    if (koMember) {
      koMember.alive = false;
      koMember.hp = 0;
    }
    koParticipant.actor.hp = 0;
    relay.pendingTagByTeam[defTeam] = null;
    if (relay.pendingTagRequestsByTeam) {
      relay.pendingTagRequestsByTeam[defTeam] = [];
    }
    if (room.relayBotAcceptAtMs) {
      room.relayBotAcceptAtMs[defTeam] = 0;
    }

    const nextAlive = relay.members
      .filter((m) => m.team === defTeam && m.alive)
      .sort((a, b) => a.slot - b.slot)[0];

    if (nextAlive) {
      performRelaySwap(room, defTeam, nextAlive.slot, 'ko_auto', nowMs);
      if (relay.mode === 'RANKED_1V1') {
        const benchOffset = defTeam === 1 ? 1 : 4;
        const benchIdx = Math.max(0, Math.min(2, nextAlive.slot - benchOffset)) as 0 | 1 | 2;
        broadcastToRoom(
          room,
          {
            type: 'relay_solo_switch',
            uid: koParticipant.uid,
            team: defTeam,
            benchIndex: benchIdx,
          },
          false
        );
      }
      return;
    }

    broadcastRelayState(room, nowMs);
    void concludeRoomMatch(room, attackerTeam);
  };

  const hasReceptiveRoomClient = (
    room: ActiveRoom,
    volatile: boolean,
    excludeUid?: string
  ): boolean => {
    const maxBuf = volatile ? VOLATILE_MAX_BUFFERED : CRITICAL_MAX_BUFFERED;
    const parts = room.participants;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (p.isBot || (excludeUid && p.uid === excludeUid)) continue;
      const ws = p.client?.ws ?? pickOpenClientForUid(p.uid)?.ws;
      if (ws && ws.readyState === WebSocket.OPEN && ws.bufferedAmount < maxBuf) {
        return true;
      }
    }
    return false;
  };

  const sendEncodedToParticipant = (
    p: RoomParticipant,
    encoded: string,
    volatile = false,
    sentSockets?: Set<WebSocket>,
    preFramed?: Buffer
  ) => {
    const maxBuf = volatile ? VOLATILE_MAX_BUFFERED : CRITICAL_MAX_BUFFERED;
    const frame = preFramed ?? encodeWsTextFrame(encoded, false);
    if (p.client?.ws) {
      const ws = p.client.ws;
      if (
        (!sentSockets || !sentSockets.has(ws)) &&
        writePreFramedToSocket(ws, frame, encoded, maxBuf)
      ) {
        sentSockets?.add(ws);
      }
      return;
    }
    if (!p.isBot) {
      const bucket = clientsByUid.get(p.uid);
      if (bucket) {
        for (const c of bucket) {
          if (
            (!sentSockets || !sentSockets.has(c.ws)) &&
            writePreFramedToSocket(c.ws, frame, encoded, maxBuf)
          ) {
            sentSockets?.add(c.ws);
          }
        }
      }
    }
  };

  const computeEffectiveVoiceTeam = (room: ActiveRoom, p: RoomParticipant): 1 | 2 => {
    if (room.mode === 'COOP_BOSS_RAID') return 1;
    if (room.mode === 'RANKED_1V1' && room.isPrivate && !room.matchedViaQueue) return 1;
    if (room.phase === 'WAITING_PRIVATE' && !room.matchedViaQueue) return 1;
    return p.team === 2 ? 2 : 1;
  };

  const buildVoicePeerSummary = (
    p: RoomParticipant,
    roomCode: string,
    voiceTeam: 1 | 2
  ): VoicePeerNetSummary => {
    const vs = voiceStateByUid.get(p.uid);
    const activeInChannel = Boolean(
      vs && vs.inCall && vs.roomCode === roomCode && vs.team === voiceTeam
    );
    return {
      uid: p.uid,
      username: p.profile.username,
      team: voiceTeam,
      inCall: activeInChannel,
      muted: activeInChannel ? Boolean(vs!.muted) : true,
      speaking: activeInChannel && !vs!.muted ? Boolean(vs!.speaking) : false,
    };
  };

  const resolveVoiceRoomForUser = (
    uid: string,
    client: ConnectedClient | null,
    requestedRoomCode?: string
  ): {
    room: ActiveRoom;
    self: RoomParticipant;
    voiceTeam: 1 | 2;
    channelHumans: RoomParticipant[];
  } | null => {
    const cleanReq =
      typeof requestedRoomCode === 'string' && requestedRoomCode.trim().length > 0
        ? requestedRoomCode.trim().toUpperCase()
        : '';
    let candidateRoom: ActiveRoom | undefined;
    if (cleanReq) {
      const byReq = rooms.get(cleanReq);
      if (byReq && byReq.phase !== 'FINISHED') {
        const part = getParticipantByUid(byReq, uid);
        if (part && !part.isBot) {
          candidateRoom = byReq;
        }
      }
    }
    if (!candidateRoom && client?.roomCode) {
      const byClient = rooms.get(client.roomCode);
      if (byClient && byClient.phase !== 'FINISHED') {
        const part = getParticipantByUid(byClient, uid);
        if (part && !part.isBot) {
          candidateRoom = byClient;
        }
      }
    }
    if (!candidateRoom) {
      const byIndex = roomByUserUid.get(uid);
      if (byIndex && rooms.has(byIndex.roomCode) && byIndex.phase !== 'FINISHED') {
        const part = getParticipantByUid(byIndex, uid);
        if (part && !part.isBot) {
          candidateRoom = byIndex;
        }
      }
    }
    if (!candidateRoom) return null;

    const self = getParticipantByUid(candidateRoom, uid);
    if (!self || self.isBot) return null;

    const voiceTeam = computeEffectiveVoiceTeam(candidateRoom, self);
    const channelHumans: RoomParticipant[] = [];
    for (let i = 0; i < candidateRoom.participants.length; i++) {
      const p = candidateRoom.participants[i];
      if (!p.isBot && computeEffectiveVoiceTeam(candidateRoom, p) === voiceTeam) {
        channelHumans.push(p);
      }
    }
    return { room: candidateRoom, self, voiceTeam, channelHumans };
  };

  const sendVoiceRoomPeersToParticipant = (
    room: ActiveRoom,
    target: RoomParticipant,
    voiceTeam: 1 | 2,
    channelHumans?: RoomParticipant[]
  ): void => {
    if (target.isBot) return;
    const members =
      channelHumans ??
      room.participants.filter(
        (p) => !p.isBot && computeEffectiveVoiceTeam(room, p) === voiceTeam
      );
    const peers: VoicePeerNetSummary[] = [];
    for (let i = 0; i < members.length; i++) {
      const m = members[i];
      if (m.uid === target.uid) continue;
      peers.push(buildVoicePeerSummary(m, room.roomCode, voiceTeam));
    }
    const pkt: Extract<ServerWsPacket, { type: 'voice_room_peers' }> = {
      type: 'voice_room_peers',
      roomCode: room.roomCode,
      team: voiceTeam,
      peers,
    };
    sendEncodedToParticipant(target, JSON.stringify(pkt), false);
  };

  const broadcastVoicePeerUpdateToChannel = (
    room: ActiveRoom,
    voiceTeam: 1 | 2,
    peerSummary: VoicePeerNetSummary,
    excludeUid?: string
  ): void => {
    const pkt: Extract<ServerWsPacket, { type: 'voice_peer_update' }> = {
      type: 'voice_peer_update',
      roomCode: room.roomCode,
      peer: peerSummary,
    };
    let encoded: string | null = null;
    let frame: Buffer | undefined;
    broadcastSentSockets.clear();
    try {
      for (let i = 0; i < room.participants.length; i++) {
        const p = room.participants[i];
        if (p.isBot || (excludeUid && p.uid === excludeUid)) continue;
        if (computeEffectiveVoiceTeam(room, p) !== voiceTeam) continue;
        if (encoded === null) {
          encoded = JSON.stringify(pkt);
          frame = encodeWsTextFrame(encoded, false);
        }
        sendEncodedToParticipant(p, encoded, false, broadcastSentSockets, frame);
      }
    } finally {
      broadcastSentSockets.clear();
    }
  };

  const syncVoiceRosterForRoom = (room: ActiveRoom): void => {
    if (room.phase === 'FINISHED') return;
    const team1Humans: RoomParticipant[] = [];
    const team2Humans: RoomParticipant[] = [];
    for (let i = 0; i < room.participants.length; i++) {
      const p = room.participants[i];
      if (p.isBot) continue;
      const vt = computeEffectiveVoiceTeam(room, p);
      const vs = voiceStateByUid.get(p.uid);
      if (vs && vs.roomCode === room.roomCode) {
        vs.team = vt;
      }
      if (vt === 2) team2Humans.push(p);
      else team1Humans.push(p);
    }
    for (let i = 0; i < team1Humans.length; i++) {
      sendVoiceRoomPeersToParticipant(room, team1Humans[i], 1, team1Humans);
    }
    for (let i = 0; i < team2Humans.length; i++) {
      sendVoiceRoomPeersToParticipant(room, team2Humans[i], 2, team2Humans);
    }
  };

  const cleanupUserVoiceState = (uid: string, explicitRoom?: ActiveRoom | null): void => {
    if (!uid) return;
    const prev = voiceStateByUid.get(uid);
    voiceStateByUid.delete(uid);
    const targetRoom =
      explicitRoom ??
      (prev?.roomCode ? rooms.get(prev.roomCode) : undefined) ??
      roomByUserUid.get(uid);
    if (!targetRoom || targetRoom.phase === 'FINISHED') return;

    const selfPart = getParticipantByUid(targetRoom, uid);
    const voiceTeam: 1 | 2 =
      selfPart && !selfPart.isBot
        ? computeEffectiveVoiceTeam(targetRoom, selfPart)
        : (prev?.team ?? 1);
    const username =
      selfPart?.profile.username ??
      liveOpsStore.getSnapshot().users[uid]?.username ??
      'Thuyền Trưởng';

    if (prev?.inCall || selfPart) {
      broadcastVoicePeerUpdateToChannel(
        targetRoom,
        voiceTeam,
        {
          uid,
          username,
          team: voiceTeam,
          inCall: false,
          muted: true,
          speaking: false,
        },
        uid
      );
    }
  };

  function broadcastRawToRoom(
    room: ActiveRoom,
    raw: string,
    volatile = false,
    excludeUid?: string,
    isPureAscii = false
  ): void {
    const maxBuf = volatile ? VOLATILE_MAX_BUFFERED : CRITICAL_MAX_BUFFERED;
    const parts = room.participants;
    const len = parts.length;

    // Ultra-fast 1v1 direct-socket path (no loop, no Set allocation/clear)
    if (len === 2 && excludeUid) {
      const other = parts[0].uid === excludeUid ? parts[1] : parts[0];
      if (other.isBot) return;
      const directWs = other.client?.ws;
      if (directWs) {
        if (isSocketReceptiveFast(directWs, maxBuf)) {
          writePreFramedToSocket(directWs, encodeWsTextFrame(raw, isPureAscii), raw, maxBuf);
        }
        return;
      }
      const bucket = clientsByUid.get(other.uid);
      if (bucket) {
        let frame: Buffer | null = null;
        for (const c of bucket) {
          if (isSocketReceptiveFast(c.ws, maxBuf)) {
            if (frame === null) frame = encodeWsTextFrame(raw, isPureAscii);
            writePreFramedToSocket(c.ws, frame, raw, maxBuf);
          }
        }
      }
      return;
    }

    // Fast single-pass path: encode RFC 6455 frame Buffer ONCE for all recipients
    let frame: Buffer | null = null;
    let usedFallback = false;
    for (let i = 0; i < len; i++) {
      const p = parts[i];
      if (p.isBot || (excludeUid && p.uid === excludeUid)) continue;
      if (p.client?.ws) {
        const ws = p.client.ws;
        if (isSocketReceptiveFast(ws, maxBuf)) {
          if (!usedFallback || !broadcastSentSockets.has(ws)) {
            if (usedFallback) broadcastSentSockets.add(ws);
            if (frame === null) frame = encodeWsTextFrame(raw, isPureAscii);
            writePreFramedToSocket(ws, frame, raw, maxBuf);
          }
        }
      } else {
        if (!usedFallback) {
          usedFallback = true;
          broadcastSentSockets.clear();
          for (let j = 0; j < i; j++) {
            const prevWs = parts[j].client?.ws;
            if (prevWs) broadcastSentSockets.add(prevWs);
          }
        }
        const bucket = clientsByUid.get(p.uid);
        if (bucket) {
          for (const c of bucket) {
            if (!broadcastSentSockets.has(c.ws) && isSocketReceptiveFast(c.ws, maxBuf)) {
              broadcastSentSockets.add(c.ws);
              if (frame === null) frame = encodeWsTextFrame(raw, isPureAscii);
              writePreFramedToSocket(c.ws, frame, raw, maxBuf);
            }
          }
        }
      }
    }
    if (usedFallback) {
      broadcastSentSockets.clear();
    }
  }

  function broadcastToRoom(
    room: ActiveRoom,
    packet: ServerWsPacket | Record<string, unknown>,
    volatile = false,
    excludeUid?: string
  ): void {
    const maxBuf = volatile ? VOLATILE_MAX_BUFFERED : CRITICAL_MAX_BUFFERED;
    const parts = room.participants;
    const len = parts.length;

    // Fast 1v1 single-target path: check socket BEFORE JSON.stringify
    if (len === 2 && excludeUid) {
      const other = parts[0].uid === excludeUid ? parts[1] : parts[0];
      if (other.isBot) return;
      const directWs = other.client?.ws;
      if (directWs) {
        if (isSocketReceptiveFast(directWs, maxBuf)) {
          const raw = JSON.stringify(packet);
          writePreFramedToSocket(directWs, encodeWsTextFrame(raw, false), raw, maxBuf);
        }
        return;
      }
    }

    // Lazy single-pass JSON.stringify + single RFC 6455 frame Buffer shared across all recipients
    let raw: string | null = null;
    let frame: Buffer | null = null;
    let usedFallback = false;
    for (let i = 0; i < len; i++) {
      const p = parts[i];
      if (p.isBot || (excludeUid && p.uid === excludeUid)) continue;
      if (p.client?.ws) {
        const ws = p.client.ws;
        if (isSocketReceptiveFast(ws, maxBuf)) {
          if (!usedFallback || !broadcastSentSockets.has(ws)) {
            if (usedFallback) broadcastSentSockets.add(ws);
            if (raw === null) {
              raw = JSON.stringify(packet);
              frame = encodeWsTextFrame(raw, false);
            }
            writePreFramedToSocket(ws, frame!, raw, maxBuf);
          }
        }
      } else {
        const bucket = clientsByUid.get(p.uid);
        if (bucket) {
          if (!usedFallback) {
            usedFallback = true;
            broadcastSentSockets.clear();
            for (let j = 0; j < i; j++) {
              const prevWs = parts[j].client?.ws;
              if (prevWs) broadcastSentSockets.add(prevWs);
            }
          }
          for (const c of bucket) {
            if (!broadcastSentSockets.has(c.ws) && isSocketReceptiveFast(c.ws, maxBuf)) {
              if (raw === null) {
                raw = JSON.stringify(packet);
                frame = encodeWsTextFrame(raw, false);
              }
              broadcastSentSockets.add(c.ws);
              writePreFramedToSocket(c.ws, frame!, raw, maxBuf);
            }
          }
        }
      }
    }
    if (usedFallback) {
      broadcastSentSockets.clear();
    }
  }

  const STARTER_OWNED_SHIPS_READONLY: string[] = [DEFAULT_STARTER_SHIP_ID];
  const STARTER_SHIP_LEVELS_READONLY: Record<string, number> = { [DEFAULT_STARTER_SHIP_ID]: 1 };

  const extractUserShipsState = (user: {
    ownedShips?: unknown;
    shipLevels?: unknown;
    equippedShipId?: unknown;
  }): {
    ownedShips: string[];
    shipLevels: Record<string, number>;
    equippedShipId: ShipId;
    equippedShipLevel: number;
  } => {
    // Fast-path for starter-ship-only captains (~95% of accounts): zero Set / Object.entries allocations!
    if (
      Array.isArray(user.ownedShips) &&
      user.ownedShips.length === 1 &&
      user.ownedShips[0] === DEFAULT_STARTER_SHIP_ID &&
      user.equippedShipId === DEFAULT_STARTER_SHIP_ID
    ) {
      const lv =
        user.shipLevels && typeof user.shipLevels === 'object'
          ? clampShipLevel((user.shipLevels as Record<string, unknown>)[DEFAULT_STARTER_SHIP_ID] ?? 1)
          : 1;
      if (lv === 1) {
        return {
          ownedShips: STARTER_OWNED_SHIPS_READONLY,
          shipLevels: STARTER_SHIP_LEVELS_READONLY,
          equippedShipId: DEFAULT_STARTER_SHIP_ID,
          equippedShipLevel: 1,
        };
      }
    }

    const rawOwned = Array.isArray(user.ownedShips)
      ? user.ownedShips.filter((sid): sid is string => isValidShipId(sid))
      : [];
    const ownedShips = Array.from(new Set<string>([DEFAULT_STARTER_SHIP_ID, ...rawOwned]));
    const shipLevels: Record<string, number> = { [DEFAULT_STARTER_SHIP_ID]: 1 };
    if (user.shipLevels && typeof user.shipLevels === 'object' && !Array.isArray(user.shipLevels)) {
      for (const [sid, lv] of Object.entries(user.shipLevels as Record<string, unknown>)) {
        if (isValidShipId(sid)) {
          shipLevels[sid] = clampShipLevel(lv);
        }
      }
    }
    for (const sid of ownedShips) {
      if (!shipLevels[sid]) {
        shipLevels[sid] = 1;
      }
    }
    const equippedShipId: ShipId =
      isValidShipId(user.equippedShipId) && ownedShips.includes(user.equippedShipId)
        ? user.equippedShipId
        : DEFAULT_STARTER_SHIP_ID;
    const equippedShipLevel = clampShipLevel(shipLevels[equippedShipId] ?? 1);
    return { ownedShips, shipLevels, equippedShipId, equippedShipLevel };
  };

  const createHumanParticipantForUid = (
    uid: string,
    client: ConnectedClient | null,
    slot: MatchSlot,
    team: 1 | 2,
    overrideOpts?: {
      fighterId?: FighterId;
      squadIds?: [FighterId, FighterId, FighterId];
      skinId?: string;
    }
  ): RoomParticipant | null => {
    const user = liveOpsStore.getSnapshot().users[uid];
    if (!user) return null;

    const desiredFighter = overrideOpts?.fighterId ?? client?.fighterId ?? user.showcaseFighterId;
    const validFighter =
      VALID_FIGHTER_ID_SET.has(desiredFighter) && isFighterPlayableByUser(user, desiredFighter)
        ? desiredFighter
        : 'luffy';
    const squadIds =
      overrideOpts?.squadIds ??
      client?.squadIds ??
      user.equippedSquadIds ?? [validFighter, 'zoro', 'sanji'];
    const skinId = overrideOpts?.skinId || client?.skinId || user.showcaseSkinId || 'skin_default';
    const profile = toPublicSummary(user);
    const shipState = extractUserShipsState(user);
    profile.equippedShipId = shipState.equippedShipId;
    profile.equippedShipLevel = shipState.equippedShipLevel;
    const spawnX = computeSpawnX(slot, team);

    return {
      uid: user.uid,
      uidJson: JSON.stringify(user.uid),
      uidIsAscii: PURE_ASCII_RE.test(user.uid),
      combatSyncPrefix: '',
      slot,
      team,
      isBot: false,
      client,
      profile,
      fighterId: validFighter,
      squadIds,
      skinId,
      ownedShips: shipState.ownedShips,
      shipLevels: shipState.shipLevels,
      votedShipId: null,
      draftLocked: false,
      disconnectedAtMs: null,
      lastCombatRelayAtMs: 0,
      actor: {
        uid: user.uid,
        slot,
        team,
        fighterId: validFighter,
        skinId,
        x: spawnX,
        y: 0,
        z: 0,
        facingYaw: team === 1 ? Math.PI / 2 : -Math.PI / 2,
        hp: RANKED_FAIR_PLAY_CAPS.normalizedBaseHp,
        maxHp: RANKED_FAIR_PLAY_CAPS.normalizedBaseHp,
        rage: 100,
        skillEnergy: 100,
        formIndex: 0,
        state: 'idle',
        damageDealt: 0,
        maxCombo: 0,
      },
    };
  };

  const createHumanParticipant = (
    client: ConnectedClient,
    slot: MatchSlot,
    team: 1 | 2
  ): RoomParticipant | null => {
    if (!client.uid) return null;
    return createHumanParticipantForUid(client.uid, client, slot, team);
  };

  const MAX_ROOM_SHIP_CHAT_MESSAGES = 30;

  const refreshRoomHumanShipInventory = (room: ActiveRoom) => {
    const dbUsers = liveOpsStore.getSnapshot().users;
    for (const p of room.participants) {
      if (p.isBot) continue;
      const stored = dbUsers[p.uid];
      if (!stored) continue;
      const shipState = extractUserShipsState(stored);
      p.ownedShips = shipState.ownedShips;
      p.shipLevels = shipState.shipLevels;
      p.profile.equippedShipId = shipState.equippedShipId;
      p.profile.equippedShipLevel = shipState.equippedShipLevel;
    }
  };

  const hasParticipantsOnTeam = (room: ActiveRoom, team: 1 | 2): boolean =>
    room.participants.some((p) => p.team === team);

  const hasHumanOnTeam = (room: ActiveRoom, team: 1 | 2): boolean =>
    room.participants.some((p) => p.team === team && !p.isBot);

  const getTeamParticipants = (room: ActiveRoom, team: 1 | 2): RoomParticipant[] =>
    room.participants.filter((p) => p.team === team);

  const getTeamShipPool = (room: ActiveRoom, team: 1 | 2): TeamShipCandidateItem[] => {
    refreshRoomHumanShipInventory(room);
    const members = getTeamParticipants(room, team);
    if (members.length === 0) return [];
    return buildSortedTeamShipPool(
      members.map((p) => ({
        uid: p.uid,
        username: p.profile.username,
        ownedShips: p.ownedShips,
        shipLevels: p.shipLevels,
        equippedShipId: p.profile.equippedShipId ?? DEFAULT_STARTER_SHIP_ID,
        equippedShipLevel: p.profile.equippedShipLevel ?? 1,
      }))
    );
  };

  const resolveWinningShipFromPool = (
    pool: TeamShipCandidateItem[],
    rawVotes: Record<string, string>,
    members: RoomParticipant[],
    preferredUid: string
  ): {
    cleanedVotes: Record<string, ShipId>;
    selectedShipId: ShipId;
    selectedShipLevel: number;
  } => {
    const poolByShipId = new Map<string, TeamShipCandidateItem>(
      pool.map((item) => [item.shipId, item])
    );
    const validVoterUids = new Set(members.map((m) => m.uid));

    const cleanedVotes: Record<string, ShipId> = {};
    for (const [voterUid, votedSid] of Object.entries(rawVotes)) {
      if (validVoterUids.has(voterUid) && isValidShipId(votedSid) && poolByShipId.has(votedSid)) {
        cleanedVotes[voterUid] = votedSid;
      }
    }

    const voteCounts = new Map<string, number>();
    let maxVotes = 0;
    for (const votedSid of Object.values(cleanedVotes)) {
      const next = (voteCounts.get(votedSid) ?? 0) + 1;
      voteCounts.set(votedSid, next);
      if (next > maxVotes) maxVotes = next;
    }

    if (maxVotes > 0) {
      const tiedTop = pool.filter((item) => (voteCounts.get(item.shipId) ?? 0) === maxVotes);
      const preferredVote = cleanedVotes[preferredUid];
      const preferredTieBreaker =
        tiedTop.length > 1 && preferredVote
          ? tiedTop.find((item) => item.shipId === preferredVote)
          : undefined;
      const winner =
        preferredTieBreaker ??
        [...tiedTop].sort(
          (a, b) =>
            b.powerRankOrder - a.powerRankOrder ||
            b.level - a.level ||
            b.combatPowerScore - a.combatPowerScore
        )[0];
      if (winner) {
        return {
          cleanedVotes,
          selectedShipId: winner.shipId,
          selectedShipLevel: winner.level,
        };
      }
    }

    const preferredPart =
      members.find((p) => p.uid === preferredUid) ??
      members.find((p) => !p.isBot) ??
      members[0];
    const preferredEquipped = preferredPart?.profile.equippedShipId ?? null;
    const preferredItem =
      preferredEquipped &&
      preferredEquipped !== DEFAULT_STARTER_SHIP_ID &&
      poolByShipId.get(preferredEquipped)
        ? poolByShipId.get(preferredEquipped)!
        : pool[pool.length - 1];

    if (preferredItem) {
      return {
        cleanedVotes,
        selectedShipId: preferredItem.shipId,
        selectedShipLevel: preferredItem.level,
      };
    }

    return {
      cleanedVotes,
      selectedShipId: DEFAULT_STARTER_SHIP_ID,
      selectedShipLevel: 1,
    };
  };

  const recomputeTeamShip = (room: ActiveRoom, team: 1 | 2): TeamShipCandidateItem[] => {
    const pool = getTeamShipPool(room, team);
    const members = getTeamParticipants(room, team);
    if (team === 2 && pool.length === 0) {
      room.team2ShipVotes = {};
      if (!room.team2ShipLocked) {
        room.team2ShipId = DEFAULT_STARTER_SHIP_ID;
        room.team2ShipLevel = 1;
      }
      return [];
    }

    const isLocked = team === 1 ? room.team1ShipLocked : room.team2ShipLocked;
    if (isLocked) {
      return pool;
    }

    const rawVotes = team === 1 ? room.team1ShipVotes : room.team2ShipVotes;
    const preferredCaptain =
      members.find((p) => p.uid === room.hostUid) ??
      members.find((p) => !p.isBot) ??
      members[0];
    const resolved = resolveWinningShipFromPool(
      pool,
      rawVotes,
      members,
      preferredCaptain?.uid ?? room.hostUid
    );

    if (team === 1) {
      room.team1ShipVotes = resolved.cleanedVotes;
      room.team1ShipId = resolved.selectedShipId;
      room.team1ShipLevel = resolved.selectedShipLevel;
      room.shipVotes = { ...resolved.cleanedVotes };
      room.selectedTeamShipId = resolved.selectedShipId;
      room.selectedTeamShipLevel = resolved.selectedShipLevel;
    } else {
      room.team2ShipVotes = resolved.cleanedVotes;
      room.team2ShipId = resolved.selectedShipId;
      room.team2ShipLevel = resolved.selectedShipLevel;
    }

    for (const p of members) {
      p.votedShipId = resolved.cleanedVotes[p.uid] ?? null;
    }
    return pool;
  };

  const getRoomVotingMembers = (room: ActiveRoom): RoomParticipant[] => {
    if (room.phase === 'WAITING_PRIVATE') {
      return room.participants;
    }
    const team1 = room.participants.filter((p) => p.team === 1);
    return team1.length > 0 ? team1 : room.participants;
  };

  const STARTER_SHIP_TEMPLATE: TeamShipCandidateItem | null = (() => {
    const built = buildSortedTeamShipPool([
      {
        uid: '_tpl',
        username: '',
        ownedShips: [DEFAULT_STARTER_SHIP_ID],
        shipLevels: { [DEFAULT_STARTER_SHIP_ID]: 1 },
        equippedShipId: DEFAULT_STARTER_SHIP_ID,
        equippedShipLevel: 1,
      },
    ]);
    return built[0] ?? null;
  })();

  const getRoomTeamShipPool = (room: ActiveRoom): TeamShipCandidateItem[] => {
    if (
      room.phase === 'WAITING_PRIVATE' &&
      room.waitingShipPoolCache &&
      !room.waitingShipPoolDirty
    ) {
      return room.waitingShipPoolCache;
    }
    refreshRoomHumanShipInventory(room);
    const votingMembers = getRoomVotingMembers(room);
    // Ultra-fast path for single-captain starter ship waiting rooms (~95% of private room churn)
    if (
      STARTER_SHIP_TEMPLATE &&
      votingMembers.length === 1 &&
      votingMembers[0].ownedShips.length === 1 &&
      votingMembers[0].ownedShips[0] === DEFAULT_STARTER_SHIP_ID &&
      (votingMembers[0].shipLevels[DEFAULT_STARTER_SHIP_ID] ?? 1) === 1
    ) {
      const m = votingMembers[0];
      const pool: TeamShipCandidateItem[] = [
        {
          ...STARTER_SHIP_TEMPLATE,
          ownerUid: m.uid,
          ownerName: m.profile.username,
        },
      ];
      if (room.phase === 'WAITING_PRIVATE') {
        room.waitingShipPoolCache = pool;
        room.waitingShipPoolDirty = false;
      }
      return pool;
    }
    const pool = buildSortedTeamShipPool(
      votingMembers.map((p) => ({
        uid: p.uid,
        username: p.profile.username,
        ownedShips: p.ownedShips,
        shipLevels: p.shipLevels,
        equippedShipId: p.profile.equippedShipId ?? DEFAULT_STARTER_SHIP_ID,
        equippedShipLevel: p.profile.equippedShipLevel ?? 1,
      }))
    );
    if (room.phase === 'WAITING_PRIVATE') {
      room.waitingShipPoolCache = pool;
      room.waitingShipPoolDirty = false;
    }
    return pool;
  };

  const recomputeRoomSelectedShip = (room: ActiveRoom): TeamShipCandidateItem[] => {
    if (room.phase === 'DRAFT') {
      recomputeTeamShip(room, 2);
      return recomputeTeamShip(room, 1);
    }

    const pool = getRoomTeamShipPool(room);
    const members = getRoomVotingMembers(room);
    const resolved = resolveWinningShipFromPool(pool, room.shipVotes ?? {}, members, room.hostUid);
    room.shipVotes = resolved.cleanedVotes;
    for (const p of room.participants) {
      p.votedShipId = room.shipVotes[p.uid] ?? null;
    }
    room.selectedTeamShipId = resolved.selectedShipId;
    room.selectedTeamShipLevel = resolved.selectedShipLevel;
    room.team1ShipId = resolved.selectedShipId;
    room.team1ShipLevel = resolved.selectedShipLevel;
    return pool;
  };

  const initializeModeSubState = (room: ActiveRoom) => {
    if (room.mode === 'COOP_BOSS_RAID') {
      const raidBosses: Array<{ id: FighterId; name: string }> = [
        { id: 'kaido', name: 'RAID BOSS: TỨ HOÀNG KAIDO (BÁCH THÚ)' },
        { id: 'loki_elbaf', name: 'RAID BOSS: HOÀNG TỬ LOKI ELBAF' },
        { id: 'bigmom_soul', name: 'RAID BOSS: NỮ HOÀNG LINH HỒN LINLIN' },
      ];
      const pick = raidBosses[crypto.randomInt(0, raidBosses.length)];
      room.bossRaid = {
        bossFighterId: pick.id,
        bossName: pick.name,
        phase: 1,
        hp: 22_000,
        maxHp: 22_000,
        x: 7,
        z: 0,
        actionLabel: 'Pha 1: Uy Áp Haki Bá Vương',
        telegraphs: [],
        dpsBoard: room.participants.map((p) => ({
          uid: p.uid,
          username: p.profile.username,
          damage: 0,
        })),
      };
      room.nextBossTelegraphAtMs = Date.now() + 4_500;
    } else if (room.mode === 'TREASURE_RUSH_2V2') {
      room.treasureRush = {
        timeRemainingSec: 0,
        team1Points: 0,
        team2Points: 0,
        dominationTeam: 0,
        dominationTimerSec: 0,
        zones: [
          {
            zoneId: 'A',
            label: 'Rương Tây Hải (A)',
            x: -16.5,
            z: -5.5,
            radius: 5.2,
            ownerTeam: 0,
            capturingTeam: 0,
            captureProgress: 0,
          },
          {
            zoneId: 'B',
            label: 'Đại Kho Báu Trung Tâm (B)',
            x: 0,
            z: 0,
            radius: 6.0,
            ownerTeam: 0,
            capturingTeam: 0,
            captureProgress: 0,
          },
          {
            zoneId: 'C',
            label: 'Rương Đông Hải (C)',
            x: 16.5,
            z: 5.5,
            radius: 5.2,
            ownerTeam: 0,
            capturingTeam: 0,
            captureProgress: 0,
          },
        ],
      };
    } else if (room.mode === 'RANKED_1V1_TEAM_RELAY') {
      const members: RelayTeamMemberNetState[] = room.participants.map((p) => {
        p.actor.rage = 0;
        return {
          uid: p.uid,
          slot: p.slot,
          team: p.team,
          username: p.profile.username,
          fighterId: p.fighterId,
          skinId: p.skinId,
          hp: p.actor.maxHp,
          maxHp: p.actor.maxHp,
          rage: 0,
          alive: true,
          isBot: p.isBot,
        };
      });
      const t1First = members.find((m) => m.team === 1)?.slot ?? 1;
      const t2First = members.find((m) => m.team === 2)?.slot ?? 4;
      room.relayState = {
        mode: 'RANKED_1V1_TEAM_RELAY',
        team1ActiveSlot: t1First,
        team2ActiveSlot: t2First,
        members,
        pendingTagByTeam: { 1: null, 2: null },
        pendingTagRequestsByTeam: { 1: [], 2: [] },
        swapCooldownSecByTeam: { 1: 0, 2: 0 },
        lastSwapNotice: null,
      };
      room.relayBotAcceptAtMs = { 1: 0, 2: 0 };
      room.relaySwapCooldownUntilMs = { 1: 0, 2: 0 };
      room.relayNextBotSimAtMs = Date.now() + 800;
    } else if (room.mode === 'RANKED_1V1') {
      const members: RelayTeamMemberNetState[] = [];
      for (const p of room.participants) {
        p.actor.rage = 0;
        const uniqueSquad = normalizeUniqueSquadIds(p.squadIds, p.fighterId);
        p.squadIds = uniqueSquad;
        p.fighterId = uniqueSquad[0];
        p.actor.fighterId = uniqueSquad[0];
        const baseSlotOffset = p.team === 1 ? 1 : 4;
        for (let idx = 0; idx < 3; idx++) {
          members.push({
            uid: p.uid,
            slot: (baseSlotOffset + idx) as MatchSlot,
            team: p.team,
            username: p.profile.username,
            fighterId: uniqueSquad[idx],
            skinId: p.skinId,
            hp: p.actor.maxHp,
            maxHp: p.actor.maxHp,
            rage: 0,
            alive: true,
            isBot: p.isBot,
          });
        }
      }
      room.relayState = {
        mode: 'RANKED_1V1',
        team1ActiveSlot: 1,
        team2ActiveSlot: 4,
        members,
        pendingTagByTeam: { 1: null, 2: null },
        pendingTagRequestsByTeam: { 1: [], 2: [] },
        swapCooldownSecByTeam: { 1: 0, 2: 0 },
        lastSwapNotice: null,
      };
      room.relayBotAcceptAtMs = { 1: 0, 2: 0 };
      room.relaySwapCooldownUntilMs = { 1: 0, 2: 0 };
    }
  };

  const toPrivateRoomParticipants = (room: ActiveRoom): PrivateRoomParticipant[] => {
    const users = liveOpsStore.getSnapshot().users;
    return room.participants.map((p) => ({
      uid: p.uid,
      showcaseFighterId: users[p.uid]?.showcaseFighterId ?? p.profile.showcaseFighterId,
      customAvatarUrl: (users[p.uid] ?? p.profile).customAvatarUrl ?? null,
      username: p.profile.username,
      fighterId: p.fighterId,
      skinId: p.skinId,
      bountyElo: p.profile.bountyElo,
      rankTier: p.profile.rankTier,
      team: p.team,
      slot: p.slot,
      isBot: p.isBot,
      equippedShipId: p.profile.equippedShipId ?? DEFAULT_STARTER_SHIP_ID,
      equippedShipLevel: p.profile.equippedShipLevel ?? 1,
      ownedShips: p.ownedShips,
      shipLevels: p.shipLevels,
      votedShipId: p.votedShipId,
    }));
  };

  const buildSquadRoomStatePayload = (
    room: ActiveRoom,
    nowMs = Date.now(),
    skipShipRecompute = false
  ): SquadRoomStatePayload => {
    const shipPool =
      skipShipRecompute && room.phase === 'WAITING_PRIVATE' && room.waitingShipPoolCache && !room.waitingShipPoolDirty
        ? room.waitingShipPoolCache
        : recomputeRoomSelectedShip(room);
    const seatBlueprint = getWaitingRoomSeatBlueprint(room.mode);
    const hostPart =
      room.participants.find((p) => p.uid === room.hostUid) ??
      room.participants.find((p) => !p.isBot) ??
      room.participants[0];
    const dbUsers = liveOpsStore.getSnapshot().users;
    const isRankedKey: RankedQueueMode =
      room.mode === 'RANKED_1V1' ||
      room.mode === 'RANKED_1V1_TEAM_RELAY' ||
      room.mode === 'TREASURE_RUSH_2V2' ||
      room.mode === 'RANKED_3V3'
        ? (room.mode as RankedQueueMode)
        : 'RANKED_1V1';

    const members: SquadRoomMember[] = [];
    const seats: SquadRoomSeat[] = new Array(seatBlueprint.length);
    for (let idx = 0; idx < seatBlueprint.length; idx++) {
      const seatDef = seatBlueprint[idx];
      let occ: RoomParticipant | null = null;
      for (let pi = 0; pi < room.participants.length; pi++) {
        if (room.participants[pi].slot === seatDef.slot) {
          occ = room.participants[pi];
          break;
        }
      }
      let member: SquadRoomMember | null = null;
      if (occ) {
        const stored = dbUsers[occ.uid];
        const rawRp = stored?.rankedRp?.[isRankedKey];
        const rankedRp = typeof rawRp === 'number' && Number.isFinite(rawRp) ? rawRp : 0;
        member = {
          uid: occ.uid,
          username: occ.profile.username,
          seatIndex: idx,
          slot: occ.slot,
          team: occ.team,
          isHost: occ.uid === hostPart?.uid,
          isReady: true,
          isBot: occ.isBot,
          fighterId: occ.fighterId,
          skinId: occ.skinId,
          bountyElo: occ.profile.bountyElo,
          rankTier: occ.profile.rankTier,
          rankedRp,
          isVip: occ.profile.isVip,
          equippedShipId: occ.profile.equippedShipId ?? DEFAULT_STARTER_SHIP_ID,
          equippedShipLevel: occ.profile.equippedShipLevel ?? 1,
          ownedShips: occ.ownedShips,
          shipLevels: occ.shipLevels,
          votedShipId: occ.votedShipId,
        };
        members.push(member);
      }
      seats[idx] = {
        seatIndex: idx,
        seatNumber: idx + 1,
        slot: seatDef.slot,
        team: seatDef.team,
        roleLabelVi: seatDef.roleLabelVi,
        occupied: Boolean(member),
        member,
      };
    }

    const filledCount = members.length;
    const maxMembers = room.maxMembers;
    const emptySeatsCount = Math.max(0, maxMembers - filledCount);
    const queueElapsedSec =
      room.isQueuing && room.queuedAtMs > 0
        ? Math.max(0, Math.floor((nowMs - room.queuedAtMs) / 1000))
        : 0;
    const estimatedAutoFillSec = room.isQueuing
      ? Math.max(0, roomFillSeconds(room.mode) - queueElapsedSec)
      : roomFillSeconds(room.mode);

    const status: SquadRoomStatePayload['status'] =
      room.phase === 'DRAFT'
        ? 'DRAFT'
        : room.phase === 'ACTIVE'
          ? 'ACTIVE'
          : room.isQueuing
            ? 'QUEUING'
            : 'WAITING';

    return {
      roomCode: room.roomCode,
      mode: room.mode,
      queueMode: room.queueMode,
      hostUid: hostPart?.uid ?? room.hostUid,
      host: hostPart.profile,
      maxMembers,
      filledCount,
      emptySeatsCount,
      isFull: filledCount >= maxMembers,
      canStartStrict: filledCount >= maxMembers,
      autoFill: room.autoFill,
      status,
      isQueuing: room.isQueuing,
      queueElapsedSec,
      estimatedAutoFillSec,
      members,
      participants: toPrivateRoomParticipants(room),
      seats,
      shipPool,
      shipVotes: room.shipVotes,
      selectedTeamShipId: room.selectedTeamShipId,
      selectedTeamShipLevel: room.selectedTeamShipLevel,
      shipChatMessages: room.shipChatMessages,
    };
  };

  const emitPrivateRoomReady = (room: ActiveRoom, nowMs = Date.now()) => {
    if (room.phase !== 'WAITING_PRIVATE' || room.participants.length === 0) return;
    if (!hasReceptiveRoomClient(room, false)) return;
    const payload = buildSquadRoomStatePayload(room, nowMs, !room.waitingShipPoolDirty);
    // Single lean packet (all frontend listeners handle `private_room_ready` top-level fields directly — 4x less bandwidth & syscalls)
    broadcastToRoom(room, {
      type: 'private_room_ready',
      roomCode: payload.roomCode,
      mode: payload.mode,
      queueMode: payload.queueMode,
      hostUid: payload.hostUid,
      host: payload.host,
      maxMembers: payload.maxMembers,
      filledCount: payload.filledCount,
      emptySeatsCount: payload.emptySeatsCount,
      isFull: payload.isFull,
      canStartStrict: payload.canStartStrict,
      autoFill: payload.autoFill,
      status: payload.status,
      isQueuing: payload.isQueuing,
      queueElapsedSec: payload.queueElapsedSec,
      estimatedAutoFillSec: payload.estimatedAutoFillSec,
      members: payload.members,
      seats: payload.seats,
      participants: payload.participants,
      shipPool: payload.shipPool,
      shipVotes: payload.shipVotes,
      selectedTeamShipId: payload.selectedTeamShipId,
      selectedTeamShipLevel: payload.selectedTeamShipLevel,
      shipChatMessages: payload.shipChatMessages,
    });
  };

  const syncTeamTagSquadLineup = (room: ActiveRoom) => {
    if (room.mode === 'RANKED_3V3' || room.mode === 'RANKED_1V1_TEAM_RELAY') {
      // Strictly 1 hero per player in 10-player MOBA 5v5 and 1v1 Team Relay 3v3
      for (let i = 0; i < room.participants.length; i++) {
        const p = room.participants[i];
        p.squadIds = [p.fighterId, p.fighterId, p.fighterId];
      }
      return;
    }
    if (room.mode === 'RANKED_1V1') {
      for (let i = 0; i < room.participants.length; i++) {
        const p = room.participants[i];
        p.squadIds = normalizeUniqueSquadIds(p.squadIds, p.fighterId);
        p.fighterId = p.squadIds[0];
        p.actor.fighterId = p.fighterId;
      }
    }
  };

  // ---- [BOT] small talk: everyone in a waiting room, the own team in the draft and in the match
  const botChatter = new BotChatter();
  const botChatOf = (room: ActiveRoom, scope: 0 | 1 | 2, nowMs: number): BotChatMemory =>
    ((room.botChat ??= {})[scope] ??= createBotChat(nowMs + 1_500 + crypto.randomInt(0, 2_500)));

  const botTalkers = (room: ActiveRoom, scope: 0 | 1 | 2): BotTalker[] => {
    const bots = room.participants.filter((p) => p.isBot && (scope === 0 || p.team === scope));
    if (bots.length === 0 || room.mode !== 'RANKED_3V3') return bots.map((p) => ({ uid: p.uid }));
    if (room.mobaSim) {
      const sim = room.mobaSim;
      return bots.map((p) => ({ uid: p.uid, role: getMobaBotInfo(sim, p.uid)?.role }));
    }
    const team = scope === 0 ? bots[0].team : scope;
    const roles = draftLanesOf(room, team);
    return bots.map((p) => ({ uid: p.uid, role: roles.get(p.uid) }));
  };

  /** Who goes where: the lanes the players asked for, the rest by what their heroes are good at. */
  const draftLanesOf = (room: ActiveRoom, only?: 1 | 2): Map<string, DraftLane> => {
    const out = new Map<string, DraftLane>();
    for (const team of only ? [only] : ([1, 2] as const)) {
      const side = room.participants.filter((p) => p.team === team);
      const roles = assignTeamRoles(side.map((p) => ({
        uid: p.uid, fighterId: p.fighterId, wish: p.draftLane, junglePriority: p.isBot ? 4 : p.draftSpellId === 'smite' ? 8 : 0,
      })));
      for (const [uid, lane] of roles) out.set(uid, lane);
    }
    return out;
  };

  /** Posts the lines whose typing time is over. Rooms without anyone to read them stay silent. */
  const tickBotChat = (room: ActiveRoom, nowMs: number): void => {
    const scopes: readonly (0 | 1 | 2)[] = room.phase === 'WAITING_PRIVATE' ? [0] : [1, 2];
    let posted = false;
    for (const scope of scopes) {
      if (scope !== 0 && !hasHumanOnTeam(room, scope)) continue;
      if (!room.participants.some((p) => p.isBot && (scope === 0 || p.team === scope))) continue;
      const mem = botChatOf(room, scope, nowMs);
      if (room.phase !== 'ACTIVE') botChatter.idle(mem, botTalkers(room, scope), nowMs);
      for (const line of botChatter.due(mem, nowMs)) {
        const who = getParticipantByUid(room, line.uid);
        if (!who?.isBot) continue;
        const said = { id: nextEphemeralId('sc'), senderUid: who.uid, senderName: who.profile.username, text: line.text, textEn: line.textEn, createdAtMs: nowMs };
        if (room.phase === 'ACTIVE') {
          if (scope !== 0) broadcastRawToTeam(room, scope, JSON.stringify({ type: 'moba_chat', message: { ...said, team: scope } } satisfies ServerWsPacket), false);
          continue;
        }
        const chat = scope === 0 ? room.shipChatMessages : scope === 1 ? room.team1ShipChat : room.team2ShipChat;
        chat.push({ ...said, suggestedShipId: null });
        if (chat.length > MAX_ROOM_SHIP_CHAT_MESSAGES) chat.splice(0, chat.length - MAX_ROOM_SHIP_CHAT_MESSAGES);
        if (scope === 1) room.shipChatMessages = [...chat];
        posted = true;
      }
    }
    if (posted) broadcastRoomVoteOrChatUpdate(room, nowMs);
  };

  const applyNaturalBotShipVotes = (room: ActiveRoom, nowMs: number) => {
    for (const team of [1, 2] as const) {
      const teamBots = room.participants.filter((p) => p.isBot && p.team === team);
      if (teamBots.length === 0) continue;
      if (team === 1 ? room.team1ShipLocked : room.team2ShipLocked) continue;

      const pool = getTeamShipPool(room, team);
      if (pool.length === 0) continue;

      const votes = team === 1 ? room.team1ShipVotes : room.team2ShipVotes;
      const chat = team === 1 ? room.team1ShipChat : room.team2ShipChat;
      const hasHumanVotes = room.participants.some(
        (p) => p.team === team && !p.isBot && Boolean(votes[p.uid])
      );

      const leadBot = teamBots[0];
      const preferredFromBot =
        leadBot.profile.equippedShipId &&
        isValidShipId(leadBot.profile.equippedShipId) &&
        pool.some((item) => item.shipId === leadBot.profile.equippedShipId)
          ? leadBot.profile.equippedShipId
          : pool[pool.length - 1].shipId;

      if (!hasHumanVotes && !votes[leadBot.uid]) {
        votes[leadBot.uid] = preferredFromBot;
        leadBot.votedShipId = preferredFromBot;
      }

      const shipEntry = SHIPS_CATALOG[preferredFromBot];
      const alreadyAnnounced = chat.some((m) => m.senderUid === leadBot.uid);
      if (!alreadyAnnounced && shipEntry) {
        chat.push({
          id: nextEphemeralId('sc'),
          senderUid: leadBot.uid,
          senderName: leadBot.profile.username,
          ...shipPitch(leadBot.uid, shipEntry.name),
          suggestedShipId: preferredFromBot,
          createdAtMs: nowMs,
        });
        if (chat.length > MAX_ROOM_SHIP_CHAT_MESSAGES) {
          chat.splice(0, chat.length - MAX_ROOM_SHIP_CHAT_MESSAGES);
        }
        if (team === 1) {
          room.shipChatMessages = [...chat];
        }
      }

      recomputeTeamShip(room, team);
    }
  };

  const shouldInstantLaunchFromShipDraft = (room: ActiveRoom): boolean => {
    if (room.phase !== 'DRAFT' || room.draftStage !== 'SHIP_DRAFT') return false;
    return (
      room.team1ShipLocked &&
      (room.team2ShipLocked ||
        room.mode === 'COOP_BOSS_RAID' ||
        !hasParticipantsOnTeam(room, 2))
    );
  };

  const transitionDraftToShipPhase = (room: ActiveRoom, nowMs: number) => {
    if (room.phase !== 'DRAFT' || room.draftStage !== 'HERO_PICK') return;
    for (const p of room.participants) {
      if (!p.draftLocked) {
        p.draftLocked = true;
      }
    }
    room.draftStage = 'SHIP_DRAFT';
    room.shipDraftEndsAtMs = nowMs + SHIP_DRAFT_DURATION_SECONDS * 1000;
    room.botShipVoteAtMs = nowMs + 1_200;
    room.botShipAutoLockAtMs = nowMs + 3_000;
    room.lastActivityAtMs = nowMs;
    recomputeTeamShip(room, 1);
    recomputeTeamShip(room, 2);
    emitDraftState(room);
  };

  const finalizeShipDraftOnTimeout = (room: ActiveRoom, nowMs: number) => {
    if (!room.team1ShipLocked) {
      if (!room.team1ShipTouched) {
        const pool1 = getTeamShipPool(room, 1);
        if (pool1.length > 0) {
          const picked = pool1[crypto.randomInt(0, pool1.length)];
          room.team1ShipId = picked.shipId;
          room.team1ShipLevel = picked.level;
          room.team1ShipRandomized = true;
          room.selectedTeamShipId = picked.shipId;
          room.selectedTeamShipLevel = picked.level;
        }
      }
      room.team1ShipLocked = true;
    }

    if (hasParticipantsOnTeam(room, 2) && !room.team2ShipLocked) {
      if (!room.team2ShipTouched) {
        const pool2 = getTeamShipPool(room, 2);
        if (pool2.length > 0) {
          const picked = pool2[crypto.randomInt(0, pool2.length)];
          room.team2ShipId = picked.shipId;
          room.team2ShipLevel = picked.level;
          room.team2ShipRandomized = true;
        }
      }
      room.team2ShipLocked = true;
    }

    room.lastActivityAtMs = nowMs;
  };

  const transitionPrivateRoomToDraft = (room: ActiveRoom, nowMs: number) => {
    if (room.phase !== 'WAITING_PRIVATE') return;
    // Ranked queue RANKED_3V3 matches 10 real humans; unranked private/casual rooms allow bot backfill!
    if (room.mode === 'RANKED_3V3' && !DEMO_3V3_BOTS && (!room.isPrivate || room.matchedViaQueue)) {
      const humanCount = room.participants.filter((p) => !p.isBot).length;
      if (humanCount < 10) {
        return;
      }
    }
    room.isQueuing = false;
    const blueprint = getModeSlotBlueprint(room.mode);
    const humanParticipants = room.participants.filter((p) => !p.isBot);
    const avgBounty =
      humanParticipants.length > 0
        ? Math.round(
            humanParticipants.reduce((sum, p) => sum + p.profile.bountyElo, 0) /
              humanParticipants.length
          )
        : INITIAL_BOUNTY_ELO;

    for (const slotMeta of blueprint) {
      if (!room.participants.some((p) => p.slot === slotMeta.slot)) {
        room.participants.push(createSeatBot(room.mode, slotMeta, avgBounty, room.participants));
      }
    }

    room.participants.sort((a, b) => a.slot - b.slot);
    deduplicateTeamFighters(room);
    syncTeamTagSquadLineup(room);
    syncRoomParticipantCaches(room);
    room.stageId =
      room.mode === 'RANKED_3V3'
        ? 'grandline'
        : STAGES[crypto.randomInt(0, STAGES.length)];
    room.phase = 'DRAFT';
    room.draftStage = 'HERO_PICK';
    room.draftTurnIndex = 0;
    room.bannedFighterIds = [];
    room.banHistory = [];
    syncRoomBucketIndex(room);
    room.lastActivityAtMs = nowMs;
    room.draftEndsAtMs = nowMs + RANKED_FAIR_PLAY_CAPS.draftDurationSeconds * 1000;
    if (room.mode === 'RANKED_3V3') beginMapDuel(room, nowMs);
    room.shipDraftEndsAtMs = 0;
    room.botShipVoteAtMs = 0;
    room.botShipAutoLockAtMs = 0;
    room.team1ShipLocked = false;
    room.team2ShipLocked = false;
    room.team1ShipTouched = false;
    room.team2ShipTouched = false;
    room.team1ShipRandomized = false;
    room.team2ShipRandomized = false;
    room.team1ShipVotes = {};
    room.team2ShipVotes = {};
    room.team1ShipChat = [];
    room.team2ShipChat = [];
    room.shipVotes = {};
    room.shipChatMessages = [];
    for (const p of room.participants) {
      p.votedShipId = null;
    }
    recomputeTeamShip(room, 1);
    recomputeTeamShip(room, 2);
    emitDraftState(room, false);
    syncVoiceRosterForRoom(room);
  };

  /** Moves every person of `other` into `seats` of `room` (keeping their order) and closes `other`. */
  const absorbWaitingRoom = (
    room: ActiveRoom,
    other: ActiveRoom,
    seats: ReadonlyArray<{ slot: MatchSlot; team: 1 | 2 }>,
    nowMs: number
  ): void => {
    const movers = other.participants.filter((p) => !p.isBot);
    for (let i = 0; i < movers.length; i++) {
      const mover = movers[i];
      const target = seats[i];
      mover.slot = target.slot;
      mover.team = target.team;
      mover.actor.slot = target.slot;
      mover.actor.team = target.team;
      mover.actor.x = computeSpawnX(target.slot, target.team);
      mover.actor.facingYaw = target.team === 1 ? Math.PI / 2 : -Math.PI / 2;
      if (mover.client) {
        mover.client.roomCode = room.roomCode;
      }
      const moverVoice = voiceStateByUid.get(mover.uid);
      if (moverVoice && moverVoice.roomCode === other.roomCode) {
        moverVoice.roomCode = room.roomCode;
        moverVoice.team = target.team;
      }
      room.participants.push(mover);
      roomByUserUid.set(mover.uid, room);
    }
    rooms.delete(other.roomCode);
    queuingWaitingRooms.delete(other);
    room.participants.sort((a, b) => a.slot - b.slot);
    syncRoomParticipantCaches(room);
    room.lastActivityAtMs = nowMs;
  };

  const pullWaitingClientsIntoQueuingRoom = (room: ActiveRoom, nowMs: number): void => {
    if (room.phase !== 'WAITING_PRIVATE' || !room.isQueuing) return;
    const modeQueue = queuesByMode[room.mode];
    const blueprint = getModeSlotBlueprint(room.mode);
    let pulledAnyHuman = false;

    if (room.mode === 'RANKED_3V3') {
      // Casual 5v5 rooms only meet other casual rooms (still unranked): whole parties, never split.
      for (const other of [...queuingWaitingRooms]) {
        if (
          other === room ||
          other.phase !== 'WAITING_PRIVATE' ||
          !other.isQueuing ||
          !other.autoFill ||
          other.mode !== 'RANKED_3V3'
        ) {
          continue;
        }
        const partySize = other.participants.filter((p) => !p.isBot).length;
        if (partySize === 0) continue;
        const seats = ([2, 1] as const)
          .map((team) =>
            blueprint.filter(
              (b) => b.team === team && !room.participants.some((p) => p.slot === b.slot)
            )
          )
          .find((open) => open.length >= partySize);
        if (seats) absorbWaitingRoom(room, other, seats, nowMs);
      }
      syncVoiceRosterForRoom(room);
      return;
    }

    // 1. Pull solo queued players into open teammate/opponent slots
    for (const candidate of [...modeQueue]) {
      const openSlot = blueprint.find(
        (b) => !room.participants.some((p) => p.slot === b.slot)
      );
      if (!openSlot) break;
      if (!candidate.uid || candidate.roomCode || candidate.ws.readyState !== WebSocket.OPEN) {
        modeQueue.delete(candidate);
        if (candidate.queuedMode === room.mode) candidate.queuedMode = null;
        continue;
      }
      if (room.participants.some((p) => p.uid === candidate.uid)) continue;

      const joined = createHumanParticipant(candidate, openSlot.slot, openSlot.team);
      if (!joined) continue;

      dequeueClient(candidate);
      candidate.roomCode = room.roomCode;
      room.matchedViaQueue = true;
      room.participants.push(joined);
      room.participants.sort((a, b) => a.slot - b.slot);
      syncRoomParticipantCaches(room);
      roomByUserUid.set(joined.uid, room);
      room.lastActivityAtMs = nowMs;
      pulledAnyHuman = true;
    }

    // 2. Pair against another queuing Waiting Room of the same mode when slots fit Team 2!
    if (
      room.mode === 'RANKED_1V1' ||
      room.mode === 'RANKED_1V1_TEAM_RELAY' ||
      room.mode === 'TREASURE_RUSH_2V2'
    ) {
      const openEnemySlots = blueprint.filter(
        (b) => b.team === 2 && !room.participants.some((p) => p.slot === b.slot)
      );
      if (openEnemySlots.length > 0) {
        for (const other of queuingWaitingRooms) {
          if (
            other === room ||
            other.phase !== 'WAITING_PRIVATE' ||
            !other.isQueuing ||
            other.mode !== room.mode
          ) {
            continue;
          }
          const otherHumans = other.participants.filter((p) => !p.isBot);
          if (otherHumans.length === 0 || otherHumans.length > openEnemySlots.length) {
            continue;
          }
          room.matchedViaQueue = true;
          absorbWaitingRoom(room, other, openEnemySlots, nowMs);
          pulledAnyHuman = true;
          break;
        }
      }
    }

    if (pulledAnyHuman) {
      syncVoiceRosterForRoom(room);
    }
  };

  const startSquadRoomQueue = (
    room: ActiveRoom,
    callerUid: string,
    opts: { autoFill: boolean; strictSeatCheck: boolean; nowMs: number }
  ): { ok: boolean; error?: string } => {
    if (room.phase !== 'WAITING_PRIVATE') {
      return { ok: false, error: 'Phòng đã bước vào giai đoạn chọn tướng hoặc chiến đấu.' };
    }
    if (!room.participants.some((p) => !p.isBot && p.uid === callerUid)) {
      return { ok: false, error: 'Bạn không thuộc phòng chờ này.' };
    }

    const seatBlueprint = getWaitingRoomSeatBlueprint(room.mode);
    const seatedCount = room.participants.filter((p) =>
      seatBlueprint.some((s) => s.slot === p.slot)
    ).length;

    if (room.mode === 'RANKED_3V3') {
      for (const part of room.participants) {
        if (part.isBot) continue;
        const lockUntil = ranked3v3LockUntilByUid.get(part.uid) ?? 0;
        if (lockUntil > opts.nowMs) {
          const queueLockRemainingSec = Math.max(1, Math.ceil((lockUntil - opts.nowMs) / 1000));
          const lockedMsg =
            part.uid === callerUid
              ? `Bạn đang bị khóa hàng chờ 5v5 MOBA (${queueLockRemainingSec}s) do không xác nhận trận trước đó.`
              : `Thành viên ${part.profile.username} đang bị khóa hàng chờ 5v5 MOBA (${queueLockRemainingSec}s).`;
          sendPacketToUid(part.uid, {
            type: 'queue_status',
            mode: 'RANKED_3V3',
            elapsedSec: 0,
            foundCount: 0,
            requiredCount: 10,
            queueLockRemainingSec,
          });
          if (part.uid !== callerUid) {
            sendPacketToUid(callerUid, {
              type: 'queue_status',
              mode: 'RANKED_3V3',
              elapsedSec: 0,
              foundCount: 0,
              requiredCount: 10,
              queueLockRemainingSec,
            });
          }
          return { ok: false, error: lockedMsg };
        }
      }
    }

    if (opts.strictSeatCheck && !opts.autoFill && seatedCount < room.maxMembers) {
      return {
        ok: false,
        error: `Phòng hiện có ${seatedCount}/${room.maxMembers} ghế. Vui lòng mời đủ đồng đội hoặc chọn "Vào Luôn — Tự Tìm Người Còn Lại"!`,
      };
    }

    room.autoFill = opts.autoFill || seatedCount < room.maxMembers;
    room.lastActivityAtMs = opts.nowMs;

    const fullBlueprint = getModeSlotBlueprint(room.mode);
    if (room.mode === 'RANKED_3V3') {
      room.autoFill = opts.autoFill;
      room.isQueuing = true;
      room.queuedAtMs = opts.nowMs;
      room.lastActivityAtMs = opts.nowMs;
      syncRoomBucketIndex(room);
      emitPrivateRoomReady(room, opts.nowMs);
      const foundCount = Math.min(
        10,
        Math.max(1, room.participants.filter((p) => !p.isBot).length)
      );
      broadcastToRoom(room, {
        type: 'queue_status',
        mode: 'RANKED_3V3',
        elapsedSec: 0,
        foundCount,
        requiredCount: 10,
        ...(room.autoFill ? { estimatedBotBackfillSec: MOBA_ROOM_FILL_SECONDS } : {}),
      });
      return { ok: true };
    }

    const allMatchSlotsFilled = fullBlueprint.every((b) =>
      room.participants.some((p) => p.slot === b.slot)
    );

    if (allMatchSlotsFilled) {
      transitionPrivateRoomToDraft(room, opts.nowMs);
      return { ok: true };
    }

    if (room.isQueuing) {
      pullWaitingClientsIntoQueuingRoom(room, opts.nowMs);
      const nowFull = fullBlueprint.every((b) =>
        room.participants.some((p) => p.slot === b.slot)
      );
      if (nowFull) {
        transitionPrivateRoomToDraft(room, opts.nowMs);
      }
      return { ok: true };
    }

    room.isQueuing = true;
    room.queuedAtMs = opts.nowMs;
    syncRoomBucketIndex(room);
    pullWaitingClientsIntoQueuingRoom(room, opts.nowMs);

    const filledAfterPull = fullBlueprint.every((b) =>
      room.participants.some((p) => p.slot === b.slot)
    );
    if (filledAfterPull) {
      transitionPrivateRoomToDraft(room, opts.nowMs);
      return { ok: true };
    }

    emitPrivateRoomReady(room, opts.nowMs);
    broadcastToRoom(room, {
      type: 'queue_status',
      mode: room.mode,
      elapsedSec: 0,
      estimatedBotBackfillSec: SQUAD_AUTO_FILL_SECONDS,
    });
    return { ok: true };
  };

  const recompactWaitingRoomSeats = (room: ActiveRoom) => {
    const seatBlueprint = getWaitingRoomSeatBlueprint(room.mode);
    const humanParts = room.participants
      .filter((p) => !p.isBot)
      .sort((a, b) => a.slot - b.slot);
    for (let i = 0; i < humanParts.length && i < seatBlueprint.length; i++) {
      const target = seatBlueprint[i];
      const part = humanParts[i];
      // Avoid stealing a slot occupied by a bot unless vacated
      const botAtTargetIdx = room.participants.findIndex(
        (p) => p.isBot && p.slot === target.slot
      );
      if (botAtTargetIdx >= 0) {
        const [evictedBot] = room.participants.splice(botAtTargetIdx, 1);
        if (evictedBot && roomByUserUid.get(evictedBot.uid) === room) {
          roomByUserUid.delete(evictedBot.uid);
        }
      }
      part.slot = target.slot;
      part.team = target.team;
      part.actor.slot = target.slot;
      part.actor.team = target.team;
      part.actor.x = computeSpawnX(target.slot, target.team);
      part.actor.facingYaw = target.team === 1 ? Math.PI / 2 : -Math.PI / 2;
    }
    room.participants.sort((a, b) => a.slot - b.slot);
    const nextHost = room.participants.find((p) => !p.isBot) ?? room.participants[0];
    if (nextHost) {
      room.hostUid = nextHost.uid;
    }
    syncRoomParticipantCaches(room);
  };

  /** A person whose connection broke during the draft keeps the seat this long; who leaves on purpose loses it at once. */
  const DRAFT_RETURN_MS = 60_000;
  const mayReturnToDraft = (room: ActiveRoom, p: RoomParticipant, nowMs = Date.now()): boolean =>
    !p.isBot && p.disconnectedAtMs !== null && nowMs - p.disconnectedAtMs < DRAFT_RETURN_MS && roomByUserUid.get(p.uid) === room;

  /** Out of a running match by one's own wish: a bot plays on at once, the seat stays free for a return. */
  const leaveRunningMatch = (client: ConnectedClient, nowMs: number): boolean => {
    const room = client.uid ? roomByUserUid.get(client.uid) : undefined;
    const p = room?.phase === 'ACTIVE' && client.uid ? getParticipantByUid(room, client.uid) : undefined;
    if (!room || !p || p.isBot) return false;
    client.roomCode = null;
    client.activeRoom = null;
    client.activeParticipant = null;
    p.client = null;
    p.disconnectedAtMs = nowMs;
    room.mobaSim?.setHeroConnected(p.uid, false, nowMs - 8_000);
    return true;
  };

  const removeUserFromWaitingRoom = (uid: string, client?: ConnectedClient | null) => {
    const room =
      (client?.roomCode ? rooms.get(client.roomCode) : undefined) ?? roomByUserUid.get(uid);
    if (client) {
      client.roomCode = null;
      client.activeRoom = null;
      client.activeParticipant = null;
    }
    if (uid) {
      cleanupUserVoiceState(uid, room ?? null);
    }
    if (!room) return;

    // Also cleanly detach & prune abandoned DRAFT rooms when a player leaves or starts a new room/queue (prevents orphaned DRAFT room leaks!)
    if (room.phase === 'DRAFT') {
      const idx = room.participants.findIndex(
        (p) => (client && p.client === client) || (!p.isBot && p.uid === uid)
      );
      if (idx >= 0) {
        const part = room.participants[idx];
        part.client = null;
        if (roomByUserUid.get(part.uid) === room) {
          roomByUserUid.delete(part.uid);
        }
      }
      const bucket = clientsByUid.get(uid);
      if (bucket) {
        for (const c of bucket) {
          if (c.roomCode === room.roomCode) {
            c.roomCode = null;
            c.activeRoom = null;
            c.activeParticipant = null;
          }
        }
      }
      const hasRemainingConnectedHuman = room.participants.some(
        (p) => !p.isBot && (p.client !== null || mayReturnToDraft(room, p))
      );
      if (!hasRemainingConnectedHuman) {
        deleteRoom(room.roomCode);
      }
      return;
    }

    if (room.phase !== 'WAITING_PRIVATE') return;

    const idx = room.participants.findIndex(
      (p) => (client && p.client === client) || (!p.isBot && p.uid === uid)
    );
    if (idx >= 0) {
      const [removed] = room.participants.splice(idx, 1);
      if (removed) {
        delete room.shipVotes[removed.uid];
        if (roomByUserUid.get(removed.uid) === room) {
          roomByUserUid.delete(removed.uid);
        }
      }
    }

    const bucket = clientsByUid.get(uid);
    if (bucket) {
      for (const c of bucket) {
        if (c.roomCode === room.roomCode) {
          c.roomCode = null;
          c.activeRoom = null;
          c.activeParticipant = null;
        }
      }
    }

    const hasRemainingHuman = room.participants.some((p) => !p.isBot);
    if (!hasRemainingHuman) {
      deleteRoom(room.roomCode);
      return;
    }

    room.isQueuing = false;
    syncRoomBucketIndex(room);
    recompactWaitingRoomSeats(room);
    room.lastActivityAtMs = Date.now();
    emitPrivateRoomReady(room);
    syncVoiceRosterForRoom(room);
  };

  const removeClientFromWaitingRoom = (client: ConnectedClient) => {
    if (!client.roomCode && !client.uid) return;
    removeUserFromWaitingRoom(client.uid ?? '', client);
  };

  const createWaitingRoomInternal = (
    uid: string,
    client: ConnectedClient | null,
    opts?: {
      mode?: OnlineQueueMode;
      fighterId?: FighterId;
      squadIds?: [FighterId, FighterId, FighterId];
      skinId?: string;
      autoFillBots?: boolean;
    }
  ): ActiveRoom => {
    const nowMs = Date.now();
    if (client) {
      dequeueClient(client);
    }
    const prevRoom = roomByUserUid.get(uid);
    if (prevRoom && (prevRoom.phase === 'WAITING_PRIVATE' || prevRoom.phase === 'DRAFT')) {
      removeUserFromWaitingRoom(uid, client);
    }

    const safeMode: OnlineQueueMode =
      opts?.mode !== undefined ? normalizeOnlineQueueMode(opts.mode) : 'RANKED_1V1';
    const openClient = client ?? pickOpenClientForUid(uid);
    if (openClient) {
      dequeueClient(openClient);
      if (opts?.fighterId && ALL_FIGHTER_IDS.includes(opts.fighterId)) {
        openClient.fighterId = opts.fighterId;
      }
      if (opts?.squadIds) {
        openClient.squadIds = opts.squadIds;
      }
      if (opts?.skinId) {
        openClient.skinId = opts.skinId;
      }
    }

    const hostPart = createHumanParticipantForUid(uid, openClient, 1, 1, opts);
    if (!hostPart) {
      throw new Error('Không tìm thấy hồ sơ Thuyền Trưởng để tạo phòng.');
    }

    let code = generateRoomCode();
    while (rooms.has(code)) code = generateRoomCode();

    const maxMembers = getSquadRoomMaxMembers(safeMode);
    const initialShipId = hostPart.profile.equippedShipId ?? DEFAULT_STARTER_SHIP_ID;
    const initialShipLv = clampShipLevel(hostPart.profile.equippedShipLevel ?? 1);
    const room: ActiveRoom = {
      roomCode: code,
      matchId: nextEphemeralId('m'),
      mode: safeMode,
      queueMode: safeMode,
      hostUid: uid,
      maxMembers,
      autoFill: Boolean(opts?.autoFillBots),
      autoFillBots: Boolean(opts?.autoFillBots),
      isQueuing: false,
      queuedAtMs: 0,
      isPrivate: true,
      phase: 'WAITING_PRIVATE',
      stageId: 'onigashima',
      createdAtMs: nowMs,
      lastActivityAtMs: nowMs,
      draftEndsAtMs: 0,
      draftStage: 'HERO_PICK',
      shipDraftEndsAtMs: 0,
      botShipVoteAtMs: 0,
      botShipAutoLockAtMs: 0,
      startedAtMs: 0,
      serverTick: 0,
      tickOffset: ++roomTickSeq,
      snapshotDirty: false,
      waitingShipPoolDirty: true,
      participants: [hostPart],
      participantByUid: new Map([[hostPart.uid, hostPart]]),
      actorRefs: [hostPart.actor],
      shipVotes: {},
      selectedTeamShipId: initialShipId,
      selectedTeamShipLevel: initialShipLv,
      shipChatMessages: [],
      team1ShipId: isValidShipId(initialShipId) ? initialShipId : DEFAULT_STARTER_SHIP_ID,
      team1ShipLevel: initialShipLv,
      team1ShipLocked: false,
      team1ShipRandomized: false,
      team1ShipTouched: false,
      team2ShipId: DEFAULT_STARTER_SHIP_ID,
      team2ShipLevel: 1,
      team2ShipLocked: false,
      team2ShipRandomized: false,
      team2ShipTouched: false,
      team1ShipVotes: {},
      team2ShipVotes: {},
      team1ShipChat: [],
      team2ShipChat: [],
    };
    recomputeRoomSelectedShip(room);

    const userSockets = clientsByUid.get(uid);
    if (userSockets) {
      for (const c of userSockets) {
        dequeueClient(c);
        c.roomCode = code;
      }
    } else if (openClient) {
      openClient.roomCode = code;
    }

    registerRoom(room);
    emitPrivateRoomReady(room, nowMs);
    return room;
  };

  const joinWaitingRoomInternal = (
    uid: string,
    rawRoomCode: string,
    client: ConnectedClient | null,
    opts?: {
      fighterId?: FighterId;
      squadIds?: [FighterId, FighterId, FighterId];
      skinId?: string;
    }
  ): ActiveRoom => {
    const nowMs = Date.now();
    const cleanCode = String(rawRoomCode || '').trim().toUpperCase();
    const room = rooms.get(cleanCode);
    if (!room || room.phase !== 'WAITING_PRIVATE') {
      throw new Error(`Phòng ${cleanCode || ''} không tồn tại hoặc trận đấu đã bắt đầu.`);
    }

    const openClient = client ?? pickOpenClientForUid(uid);
    if (openClient) {
      dequeueClient(openClient);
      if (openClient.roomCode && openClient.roomCode !== room.roomCode) {
        removeUserFromWaitingRoom(uid, openClient);
      }
    } else {
      const prevRoom = roomByUserUid.get(uid);
      if (prevRoom && prevRoom.roomCode !== room.roomCode && prevRoom.phase === 'WAITING_PRIVATE') {
        removeUserFromWaitingRoom(uid, null);
      }
    }

    const existing = room.participants.find((p) => p.uid === uid);
    if (existing) {
      if (openClient) {
        existing.client = openClient;
        openClient.roomCode = room.roomCode;
      }
      existing.disconnectedAtMs = null;
      room.lastActivityAtMs = nowMs;
      emitPrivateRoomReady(room, nowMs);
      return room;
    }

    const waitingBlueprint = getWaitingRoomSeatBlueprint(room.mode);
    const fullBlueprint = getModeSlotBlueprint(room.mode);
    let nextSeat =
      waitingBlueprint.find((b) => !room.participants.some((p) => p.slot === b.slot)) ??
      fullBlueprint.find((b) => !room.participants.some((p) => p.slot === b.slot));
    if (!nextSeat) {
      const botsOnTeam1First = [
        ...room.participants.filter((p) => p.isBot && p.team === 1).reverse(),
        ...room.participants.filter((p) => p.isBot && p.team !== 1).reverse(),
      ];
      const botToReplace = botsOnTeam1First[0];
      if (botToReplace) {
        const bIdx = room.participants.indexOf(botToReplace);
        if (bIdx >= 0) room.participants.splice(bIdx, 1);
        delete room.shipVotes[botToReplace.uid];
        if (roomByUserUid.get(botToReplace.uid) === room) {
          roomByUserUid.delete(botToReplace.uid);
        }
        nextSeat = { slot: botToReplace.slot, team: botToReplace.team };
      }
    }
    if (!nextSeat) {
      throw new Error(`Phòng ${cleanCode} đã đủ người chơi.`);
    }

    const guest = createHumanParticipantForUid(uid, openClient, nextSeat.slot, nextSeat.team, opts);
    if (!guest) {
      throw new Error('Không tìm thấy hồ sơ Thuyền Trưởng.');
    }

    const userSockets = clientsByUid.get(uid);
    if (userSockets) {
      for (const c of userSockets) {
        dequeueClient(c);
        c.roomCode = room.roomCode;
      }
    } else if (openClient) {
      openClient.roomCode = room.roomCode;
    }

    room.participants.push(guest);
    room.participants.sort((a, b) => a.slot - b.slot);
    syncRoomParticipantCaches(room);
    roomByUserUid.set(guest.uid, room);
    room.lastActivityAtMs = nowMs;
    recomputeRoomSelectedShip(room);

    emitPrivateRoomReady(room, nowMs);

    if (room.isQueuing) {
      const fullBlueprint = getModeSlotBlueprint(room.mode);
      if (fullBlueprint.every((b) => room.participants.some((p) => p.slot === b.slot))) {
        transitionPrivateRoomToDraft(room, nowMs);
      }
    }
    if (room.phase === 'WAITING_PRIVATE') {
      syncVoiceRosterForRoom(room);
    }
    return room;
  };

  const broadcastRoomVoteOrChatUpdate = (room: ActiveRoom, nowMs: number) => {
    if (room.phase === 'WAITING_PRIVATE') {
      emitPrivateRoomReady(room, nowMs);
    } else if (room.phase === 'DRAFT') {
      emitDraftState(room);
    }
  };

  const voteShipInRoom = (
    room: ActiveRoom,
    callerUid: string,
    rawShipId: string,
    nowMs = Date.now()
  ): void => {
    if (room.phase !== 'WAITING_PRIVATE' && room.phase !== 'DRAFT') {
      throw new Error('Chỉ có thể bầu chọn Chiến Hạm trong Phòng Chờ hoặc Chọn Tướng.');
    }
    const callerPart = room.participants.find((p) => !p.isBot && p.uid === callerUid);
    if (!callerPart) {
      throw new Error('Bạn không thuộc phòng này.');
    }

    const cleanShipId = String(rawShipId || '').trim();
    if (!isValidShipId(cleanShipId)) {
      throw new Error('Chiến hạm không hợp lệ.');
    }

    if (room.phase === 'DRAFT') {
      const team = callerPart.team;
      const isLocked = team === 1 ? room.team1ShipLocked : room.team2ShipLocked;
      if (isLocked) {
        throw new Error('Đội của bạn đã khóa Chiến Hạm.');
      }
      const pool = getTeamShipPool(room, team);
      if (!pool.some((item) => item.shipId === cleanShipId)) {
        throw new Error('Chiến hạm này chưa có thành viên nào trong đội sở hữu.');
      }

      if (team === 1) {
        room.team1ShipVotes[callerUid] = cleanShipId;
        room.team1ShipTouched = true;
      } else {
        room.team2ShipVotes[callerUid] = cleanShipId;
        room.team2ShipTouched = true;
      }
      callerPart.votedShipId = cleanShipId;
      room.lastActivityAtMs = nowMs;
      recomputeTeamShip(room, team);
      broadcastRoomVoteOrChatUpdate(room, nowMs);
      return;
    }

    const pool = getRoomTeamShipPool(room);
    const inPool = pool.find((item) => item.shipId === cleanShipId);
    if (!inPool) {
      throw new Error('Chiến hạm này chưa có thành viên nào trong đội sở hữu.');
    }

    room.shipVotes[callerUid] = cleanShipId;
    callerPart.votedShipId = cleanShipId;
    room.lastActivityAtMs = nowMs;
    recomputeRoomSelectedShip(room);
    broadcastRoomVoteOrChatUpdate(room, nowMs);
  };

  const appendShipChatInRoom = (
    room: ActiveRoom,
    callerUid: string,
    rawText: string,
    rawSuggestedShipId?: string | null,
    nowMs = Date.now()
  ): RoomShipChatMessage => {
    if (room.phase !== 'WAITING_PRIVATE' && room.phase !== 'DRAFT') {
      throw new Error('Chỉ có thể thảo luận Chiến Hạm trong Phòng Chờ hoặc Chọn Tướng.');
    }
    const callerPart = room.participants.find((p) => !p.isBot && p.uid === callerUid);
    if (!callerPart) {
      throw new Error('Bạn không thuộc phòng này.');
    }

    const cleanText = cleanChatText(rawText, 140);
    if (cleanText.length < 1 || cleanText.length > 140) {
      throw new Error('Tin nhắn thảo luận cần từ 1 đến 140 ký tự.');
    }

    if (room.phase === 'DRAFT') {
      const team = callerPart.team;
      const pool = getTeamShipPool(room, team);
      const isLocked = team === 1 ? room.team1ShipLocked : room.team2ShipLocked;
      let suggestedShipId: string | null = null;
      if (typeof rawSuggestedShipId === 'string' && rawSuggestedShipId.trim()) {
        const candidateId = rawSuggestedShipId.trim();
        if (isValidShipId(candidateId) && pool.some((item) => item.shipId === candidateId)) {
          suggestedShipId = candidateId;
          if (!isLocked) {
            if (team === 1) {
              room.team1ShipVotes[callerUid] = candidateId;
              room.team1ShipTouched = true;
            } else {
              room.team2ShipVotes[callerUid] = candidateId;
              room.team2ShipTouched = true;
            }
            callerPart.votedShipId = candidateId;
          }
        }
      }

      const chatMsg: RoomShipChatMessage = {
        id: nextEphemeralId('sc'),
        senderUid: callerPart.uid,
        senderName: callerPart.profile.username,
        text: cleanText,
        suggestedShipId,
        createdAtMs: nowMs,
      };
      const chatArr = team === 1 ? room.team1ShipChat : room.team2ShipChat;
      chatArr.push(chatMsg);
      botChatter.answer(botChatOf(room, team, nowMs), botTalkers(room, team), cleanText, nowMs);
      if (chatArr.length > MAX_ROOM_SHIP_CHAT_MESSAGES) {
        chatArr.splice(0, chatArr.length - MAX_ROOM_SHIP_CHAT_MESSAGES);
      }
      if (team === 1) {
        room.shipChatMessages = [...chatArr];
      }

      room.lastActivityAtMs = nowMs;
      recomputeTeamShip(room, team);
      broadcastRoomVoteOrChatUpdate(room, nowMs);
      return chatMsg;
    }

    const pool = getRoomTeamShipPool(room);
    let suggestedShipId: string | null = null;
    if (typeof rawSuggestedShipId === 'string' && rawSuggestedShipId.trim()) {
      const candidateId = rawSuggestedShipId.trim();
      if (pool.some((item) => item.shipId === candidateId)) {
        suggestedShipId = candidateId;
        room.shipVotes[callerUid] = candidateId;
        callerPart.votedShipId = candidateId;
      }
    }

    const chatMsg: RoomShipChatMessage = {
      id: nextEphemeralId('sc'),
      senderUid: callerPart.uid,
      senderName: callerPart.profile.username,
      text: cleanText,
      suggestedShipId,
      createdAtMs: nowMs,
    };
    room.shipChatMessages.push(chatMsg);
    botChatter.answer(botChatOf(room, 0, nowMs), botTalkers(room, 0), cleanText, nowMs);
    if (room.shipChatMessages.length > MAX_ROOM_SHIP_CHAT_MESSAGES) {
      room.shipChatMessages.splice(
        0,
        room.shipChatMessages.length - MAX_ROOM_SHIP_CHAT_MESSAGES
      );
    }

    room.lastActivityAtMs = nowMs;
    if (suggestedShipId) {
      recomputeRoomSelectedShip(room);
    }
    broadcastRoomVoteOrChatUpdate(room, nowMs);
    return chatMsg;
  };

  const lockShipInRoom = (
    room: ActiveRoom,
    callerUid: string,
    rawShipId?: string,
    nowMs = Date.now()
  ): void => {
    if (room.phase !== 'DRAFT' || room.draftStage !== 'SHIP_DRAFT') {
      throw new Error('Chỉ có thể khóa Chiến Hạm trong giai đoạn Chọn Thuyền.');
    }
    const callerPart = room.participants.find((p) => !p.isBot && p.uid === callerUid);
    if (!callerPart) {
      throw new Error('Bạn không thuộc phòng này.');
    }

    const team = callerPart.team;
    const alreadyLocked = team === 1 ? room.team1ShipLocked : room.team2ShipLocked;
    if (!alreadyLocked) {
      if (typeof rawShipId === 'string' && rawShipId.trim().length > 0) {
        const cleanShipId = rawShipId.trim();
        const pool = getTeamShipPool(room, team);
        if (!isValidShipId(cleanShipId) || !pool.some((item) => item.shipId === cleanShipId)) {
          throw new Error('Chiến hạm này chưa có thành viên nào trong đội sở hữu.');
        }
        if (team === 1) {
          room.team1ShipVotes[callerUid] = cleanShipId;
        } else {
          room.team2ShipVotes[callerUid] = cleanShipId;
        }
        callerPart.votedShipId = cleanShipId;
        recomputeTeamShip(room, team);
      }

      if (team === 1) {
        room.team1ShipTouched = true;
        room.team1ShipLocked = true;
      } else {
        room.team2ShipTouched = true;
        room.team2ShipLocked = true;
      }
    }

    const otherTeam: 1 | 2 = team === 1 ? 2 : 1;
    if (hasParticipantsOnTeam(room, otherTeam) && !hasHumanOnTeam(room, otherTeam)) {
      applyNaturalBotShipVotes(room, nowMs);
      if (otherTeam === 1) {
        room.team1ShipLocked = true;
      } else {
        room.team2ShipLocked = true;
      }
    }

    room.lastActivityAtMs = nowMs;
    emitDraftState(room);
    if (shouldInstantLaunchFromShipDraft(room)) {
      launchRoomMatch(room);
    }
  };

  squadRoomApiBridge = {
    getStateForUser: (uid: string) => {
      const room = roomByUserUid.get(uid);
      if (!room || room.phase === 'FINISHED') return null;
      return buildSquadRoomStatePayload(room);
    },
    getStateByCode: (roomCode: string) => {
      const clean = String(roomCode || '').trim().toUpperCase();
      const room = rooms.get(clean);
      if (!room || room.phase === 'FINISHED') return null;
      return buildSquadRoomStatePayload(room);
    },
    createForUser: (uid, opts) => {
      const room = createWaitingRoomInternal(uid, pickOpenClientForUid(uid), opts);
      return buildSquadRoomStatePayload(room);
    },
    joinForUser: (uid, roomCode, opts) => {
      const room = joinWaitingRoomInternal(uid, roomCode, pickOpenClientForUid(uid), opts);
      return buildSquadRoomStatePayload(room);
    },
    startQueueForUser: (uid, opts) => {
      const cleanCode = opts?.roomCode ? opts.roomCode.trim().toUpperCase() : '';
      const room = (cleanCode ? rooms.get(cleanCode) : undefined) ?? roomByUserUid.get(uid);
      if (!room) {
        throw new Error('Bạn hiện chưa ở trong phòng chờ nào.');
      }
      const autoFill = Boolean(opts?.autoFill);
      const res = startSquadRoomQueue(room, uid, {
        autoFill,
        strictSeatCheck: !autoFill,
        nowMs: Date.now(),
      });
      if (!res.ok) {
        throw new Error(res.error || 'Không thể bắt đầu ghép trận.');
      }
      return buildSquadRoomStatePayload(room);
    },
    voteShipForUser: (uid, shipId, roomCode) => {
      const cleanCode = roomCode ? roomCode.trim().toUpperCase() : '';
      const room = (cleanCode ? rooms.get(cleanCode) : undefined) ?? roomByUserUid.get(uid);
      if (!room) {
        throw new Error('Bạn hiện chưa ở trong phòng chờ nào.');
      }
      voteShipInRoom(room, uid, shipId, Date.now());
      return buildSquadRoomStatePayload(room);
    },
    sendShipChatForUser: (uid, text, suggestedShipId, roomCode) => {
      const cleanCode = roomCode ? roomCode.trim().toUpperCase() : '';
      const room = (cleanCode ? rooms.get(cleanCode) : undefined) ?? roomByUserUid.get(uid);
      if (!room) {
        throw new Error('Bạn hiện chưa ở trong phòng chờ nào.');
      }
      appendShipChatInRoom(room, uid, text, suggestedShipId, Date.now());
      return buildSquadRoomStatePayload(room);
    },
    leaveForUser: (uid) => {
      removeUserFromWaitingRoom(uid, pickOpenClientForUid(uid));
      return { ok: true };
    },
  };

  sendRoomInviteProvider = (targetUid: string, invite: RoomInvitePayload) => {
    const bucket = clientsByUid.get(targetUid);
    let delivered = false;
    if (bucket && bucket.size > 0) {
      for (const c of bucket) {
        if (c.ws.readyState === WebSocket.OPEN) {
          sendPacket(c.ws, {
            type: 'room_invite_received',
            invite,
          });
          delivered = true;
        }
      }
    }
    if (delivered) {
      return { deliveredOnline: true };
    }

    // Ambient-online Seed Legend Captain friendly squad join support for solo players
    if (SEED_AMBIENT_ONLINE_UIDS.has(targetUid)) {
      const seedUser = liveOpsStore.getSnapshot().users[targetUid];
      if (seedUser && seedUser.ipHash === 'seed') {
        const timer = setTimeout(() => {
          const room = rooms.get(invite.roomCode);
          if (!room || room.phase !== 'WAITING_PRIVATE') return;
          if (room.participants.some((p) => p.uid === targetUid)) return;
          const seatBlueprint = getWaitingRoomSeatBlueprint(room.mode);
          const openSeat = seatBlueprint.find(
            (b) => !room.participants.some((p) => p.slot === b.slot)
          );
          if (!openSeat) return;

          const seedShips = extractUserShipsState(seedUser);
          const summary: PlayerPublicSummary = {
            ...toPublicSummary(seedUser),
            equippedShipId: seedShips.equippedShipId,
            equippedShipLevel: seedShips.equippedShipLevel,
            isBot: true,
          };
          const spawnX = computeSpawnX(openSeat.slot, openSeat.team);
          const seedParticipant: RoomParticipant = {
            uid: seedUser.uid,
            uidJson: JSON.stringify(seedUser.uid),
            uidIsAscii: PURE_ASCII_RE.test(seedUser.uid),
            combatSyncPrefix: '',
            slot: openSeat.slot,
            team: openSeat.team,
            isBot: true,
            client: null,
            profile: summary,
            fighterId: seedUser.showcaseFighterId,
            squadIds: seedUser.equippedSquadIds,
            skinId: seedUser.showcaseSkinId || 'skin_default',
            ownedShips: seedShips.ownedShips,
            shipLevels: seedShips.shipLevels,
            votedShipId: null,
            draftLocked: true,
            disconnectedAtMs: null,
            lastCombatRelayAtMs: 0,
            actor: {
              uid: seedUser.uid,
              slot: openSeat.slot,
              team: openSeat.team,
              fighterId: seedUser.showcaseFighterId,
              skinId: seedUser.showcaseSkinId || 'skin_default',
              x: spawnX,
              y: 0,
              z: 0,
              facingYaw: openSeat.team === 1 ? Math.PI / 2 : -Math.PI / 2,
              hp: RANKED_FAIR_PLAY_CAPS.normalizedBaseHp,
              maxHp: RANKED_FAIR_PLAY_CAPS.normalizedBaseHp,
              rage: 100,
              skillEnergy: 100,
              formIndex: 0,
              state: 'idle',
              damageDealt: 0,
              maxCombo: 0,
            },
          };
          room.participants.push(seedParticipant);
          room.participants.sort((a, b) => a.slot - b.slot);
          syncRoomParticipantCaches(room);
          roomByUserUid.set(seedUser.uid, room);
          room.lastActivityAtMs = Date.now();
          recomputeRoomSelectedShip(room);
          emitPrivateRoomReady(room);
        }, 850);
        timer.unref();
        return { deliveredOnline: true };
      }
    }

    return { deliveredOnline: false };
  };

  const emitDraftState = (room: ActiveRoom, recomputeShips = true) => {
    if (recomputeShips) {
      recomputeTeamShip(room, 1);
      recomputeTeamShip(room, 2);
    }
    if (!hasReceptiveRoomClient(room, false)) return;
    const nowMs = Date.now();
    const heroSecondsRemaining = Math.max(0, Math.ceil((room.draftEndsAtMs - nowMs) / 1000));
    const shipDraftSecondsRemaining =
      room.draftStage === 'SHIP_DRAFT'
        ? Math.max(0, Math.ceil((room.shipDraftEndsAtMs - nowMs) / 1000))
        : 0;
    const secondsRemaining =
      room.draftStage === 'SHIP_DRAFT' ? shipDraftSecondsRemaining : heroSecondsRemaining;

    const lanes = room.mode === 'RANKED_3V3' ? draftLanesOf(room) : undefined;
    const playersPayload = room.participants.map((p) => {
      const lane = lanes?.get(p.uid);
      return {
        slot: p.slot,
        team: p.team,
        profile: p.profile,
        fighterId: p.fighterId,
        squadIds: p.squadIds,
        skinId: p.skinId,
        locked: p.draftLocked,
        ownedShips: p.ownedShips,
        shipLevels: p.shipLevels,
        votedShipId: p.votedShipId,
        ...(lane
          ? {
              lane,
              laneSet: Boolean(p.draftLane),
              spellId: p.draftSpellId ?? (p.isBot ? DRAFT_LANE_MAP[lane].spell : ('flash' as const)),
              petId: p.draftPetId ?? null,
            }
          : {}),
      };
    });

    const turnIdx = room.draftTurnIndex ?? 0;
    const currentTurn =
      room.mode === 'RANKED_3V3' && room.draftStage === 'BAN_PICK'
        ? MOBA_DRAFT_TURNS[turnIdx]
        : undefined;

    const baseDraft = {
      type: 'draft_state' as const,
      roomCode: room.roomCode,
      mode: room.mode,
      draftStage: room.draftStage,
      ...(currentTurn
        ? {
            banPickPhase: currentTurn.phase,
            activeTurnIndex: turnIdx,
            activeTurnSlots: currentTurn.slots,
            activeTurnTeam: currentTurn.team,
            turnSecondsRemaining: heroSecondsRemaining,
          }
        : {}),
      ...(room.mapDuel ? { mapDuel: toMapDuelNetState(room) } : {}),
      ...(room.mobaMapTheme ? { mobaMapTheme: room.mobaMapTheme } : {}),
      ...(room.bannedFighterIds && room.bannedFighterIds.length > 0
        ? { bannedFighterIds: room.bannedFighterIds }
        : {}),
      ...(room.banHistory && room.banHistory.length > 0
        ? { banHistory: room.banHistory }
        : {}),
      secondsRemaining,
      shipDraftSecondsRemaining,
      stageId: room.stageId,
      team1ShipId: room.team1ShipId,
      team1ShipLevel: room.team1ShipLevel,
      team1ShipLocked: room.team1ShipLocked,
      team1ShipRandomized: room.team1ShipRandomized,
      team2ShipId: room.team2ShipId,
      team2ShipLevel: room.team2ShipLevel,
      team2ShipLocked: room.team2ShipLocked,
      team2ShipRandomized: room.team2ShipRandomized,
      team1ShipVotes: room.team1ShipVotes,
      team2ShipVotes: room.team2ShipVotes,
      team1ShipChat: room.team1ShipChat,
      team2ShipChat: room.team2ShipChat,
      players: playersPayload,
    };

    const needsTeam1 = hasHumanOnTeam(room, 1);
    const needsTeam2 = hasHumanOnTeam(room, 2);

    const encodedTeam1 = needsTeam1
      ? JSON.stringify({
          ...baseDraft,
          shipVotes: room.team1ShipVotes,
          selectedTeamShipId: room.team1ShipId,
          selectedTeamShipLevel: room.team1ShipLevel,
          shipChatMessages: room.team1ShipChat,
        } satisfies ServerWsPacket)
      : '';

    const encodedTeam2 = needsTeam2
      ? JSON.stringify({
          ...baseDraft,
          shipVotes: room.team2ShipVotes,
          selectedTeamShipId: room.team2ShipId,
          selectedTeamShipLevel: room.team2ShipLevel,
          shipChatMessages: room.team2ShipChat,
        } satisfies ServerWsPacket)
      : '';

    const frameTeam1 = encodedTeam1 ? encodeWsTextFrame(encodedTeam1, false) : undefined;
    const frameTeam2 = encodedTeam2 ? encodeWsTextFrame(encodedTeam2, false) : undefined;

    broadcastSentSockets.clear();
    try {
      for (let i = 0; i < room.participants.length; i++) {
        const p = room.participants[i];
        if (p.isBot) continue;
        const payloadStr = p.team === 2 ? encodedTeam2 : encodedTeam1;
        if (payloadStr) {
          sendEncodedToParticipant(
            p,
            payloadStr,
            false,
            broadcastSentSockets,
            p.team === 2 ? frameTeam2 : frameTeam1
          );
        }
      }
    } finally {
      broadcastSentSockets.clear();
    }
  };

  const buildMatchStartPacketForTeam = (
    room: ActiveRoom,
    team: 1 | 2
  ): Extract<ServerWsPacket, { type: 'match_start' }> => {
    let humanCount = 0;
    for (let i = 0; i < room.participants.length; i++) {
      if (!room.participants[i].isBot) humanCount += 1;
    }
    const isBotMatch = humanCount <= 1;
    const accounts = liveOpsStore.getSnapshot().users;
    const botCard = (p: RoomParticipant) => {
      const level = room.mobaSim ? getMobaBotInfo(room.mobaSim, p.uid)?.level : undefined;
      const { rankRp, masteryPoints } = botStanding(p.uid, level ?? botLevelForBounty(p.profile.bountyElo));
      return { botRankRp: rankRp, masteryPoints };
    };
    const playersPayload = room.participants.map((p) => {
      const effShipId = p.team === 2 ? room.team2ShipId : room.team1ShipId;
      const effShipLevel = p.team === 2 ? room.team2ShipLevel : room.team1ShipLevel;
      return {
        slot: p.slot,
        team: p.team,
        profile: {
          ...p.profile,
          equippedShipId: effShipId,
          equippedShipLevel: effShipLevel,
        },
        fighterId: p.fighterId,
        squadIds: p.squadIds,
        skinId: p.skinId,
        teamShipId: effShipId,
        teamShipLevel: effShipLevel,
        ...(p.isBot ? botCard(p) : { masteryPoints: p.matchMastery ?? accounts[p.profile.uid]?.heroMastery?.[p.fighterId]?.points ?? 0 }),
      };
    });

    return {
      type: 'match_start',
      roomCode: room.roomCode,
      ...(room.mode === 'RANKED_3V3' ? { region: process.env.GRANDLINE_REGION || 'home' } : {}),
      mode: room.mode,
      stageId: room.stageId,
      ...(room.mobaMapTheme ? { mobaMapTheme: room.mobaMapTheme } : {}),
      isBotMatch,
      team1ShipId: room.team1ShipId,
      team1ShipLevel: room.team1ShipLevel,
      team2ShipId: room.team2ShipId,
      team2ShipLevel: room.team2ShipLevel,
      selectedTeamShipId: team === 2 ? room.team2ShipId : room.team1ShipId,
      selectedTeamShipLevel: team === 2 ? room.team2ShipLevel : room.team1ShipLevel,
      shipVotes: team === 2 ? room.team2ShipVotes : room.team1ShipVotes,
      players: playersPayload,
    };
  };

  const launchRoomMatch = (room: ActiveRoom, localOnly = false) => {
    if (room.phase !== 'DRAFT') return;
    if (!localOnly && nodes.length && room.mode === 'RANKED_3V3' && room.participants.length === 10) {
      const humans = room.participants.filter(p => !p.isBot);
      const node = commonRegion(nodes, humans.map(p => p.client?.regionPing), Date.now());
      if (node) {
        // Freeze this exact draft. The home socket stays authenticated for voice,
        // reconnection and settlement but never simulates a second copy of the match.
        const users = liveOpsStore.getSnapshot().users;
        const payload = {
          ...room, actorRefs: [], participantByUid: undefined, botChat: undefined, mapDuel: undefined,
          team1ShipChat: [], team2ShipChat: [], shipChatMessages: [], waitingShipPoolCache: undefined,
          participants: room.participants.map(p => ({
            ...p, client: null, matchSkills: users[p.uid]?.ownedCustomSkills ?? [],
            matchRp: users[p.uid]?.rankedRp?.RANKED_3V3 ?? 0,
            matchMastery: users[p.uid]?.heroMastery?.[p.fighterId]?.points ?? 0,
          })),
        };
        room.phase = 'ACTIVE';
        draftRooms.delete(room);
        syncRoomParticipantCaches(room);
        const stop = (interrupted: boolean) => {
          for (const p of humans) if (p.client) sendPacket(p.client.ws, {
            type: 'region_stop', roomCode: room.roomCode, interrupted,
          });
        };
        room.regionLink = reserveMatch(node, room, payload, {
          deliver(uid, msg) {
            const c = room.participantByUid.get(uid)?.client;
            if (c) sendPacket(c.ws, msg);
          },
          fallback() {
            stop(false);
            room.regionLink = undefined;
            room.phase = 'DRAFT';
            launchRoomMatch(room, true);
          },
          started() {
            room.lastActivityAtMs = room.startedAtMs = Date.now();
            syncVoiceRosterForRoom(room);
          },
          interrupted() {
            stop(true);
            deleteRoom(room.roomCode);
          },
          settle(winner, stats, invalid) {
            room.regionStats = stats;
            room.rankedInvalidated ||= invalid;
            for (const score of stats) {
              const actor = room.participantByUid.get(score.uid)!.actor;
              actor.damageDealt = score.damage;
              actor.maxCombo = score.maxCombo;
            }
            void concludeRoomMatch(room, winner);
          },
        });
        return;
      }
    }
    const nowMs = Date.now();
    recomputeTeamShip(room, 1);
    recomputeTeamShip(room, 2);
    room.phase = 'ACTIVE';
    room.startedAtMs = nowMs;
    room.lastActivityAtMs = nowMs;
    room.snapshotDirty = true;
    syncRoomBucketIndex(room);
    syncTeamTagSquadLineup(room);
    syncRoomParticipantCaches(room);
    // Apply fair-play normalized HP pool for team modes (2v2 / 3v3 Twin-Stronghold endurance) vs 1v1
    const modeBaseHp =
      room.mode === 'TREASURE_RUSH_2V2' || room.mode === 'RANKED_3V3'
        ? RANKED_FAIR_PLAY_CAPS.teamModeNormalizedBaseHp
        : RANKED_FAIR_PLAY_CAPS.normalizedBaseHp;
    for (let i = 0; i < room.participants.length; i++) {
      const part = room.participants[i];
      const actor = part.actor;
      actor.maxHp = modeBaseHp;
      actor.hp = modeBaseHp;
      part.antiCheat = undefined;
      if (room.mode !== 'RANKED_3V3') {
        const baseSpawnX =
          room.mode === 'TREASURE_RUSH_2V2' ? 11.0 : room.mode === 'COOP_BOSS_RAID' ? 8.4 : 5.2;
        const laneSpread = (Math.max(0, (part.slot - 1) % 3) - 0) * 1.8;
        actor.x = part.team === 1 ? -(baseSpawnX + laneSpread) : baseSpawnX + laneSpread;
        actor.y = 0;
        actor.z = 0;
        actor.facingYaw = part.team === 1 ? round2(Math.PI / 2) : round2(-Math.PI / 2);
      }
    }
    if (room.mode === 'RANKED_3V3') {
      const users = liveOpsStore.getSnapshot().users;
      room.mobaSim = new MobaMatchSimulation(
        room.roomCode,
        room.participants.map((p) => ({
          uid: p.uid,
          slot: p.slot,
          team: p.team,
          username: p.profile.username,
          fighterId: p.fighterId,
          skinId: p.skinId,
          maxHp: modeBaseHp,
          laneWish: p.draftLane,
          spellId: p.draftSpellId,
          variants: {
            skill1VariantId: users[p.uid]?.loadouts?.[p.fighterId]?.equippedSkill1Id,
            skill2VariantId: users[p.uid]?.loadouts?.[p.fighterId]?.equippedSkill2Id,
          },
          isBot: p.isBot,
        })),
        nowMs
      );
      // All paths into ranked play (including premades) use the human 5v5 ladder.
      const humanLevels = room.participants.filter(p=>!p.isBot).map(p=>
        botLevelForRankedRp(p.matchRp ?? users[p.uid]?.rankedRp?.RANKED_3V3 ?? 0));
      const lobbyLevel = humanLevels.length
        ? Math.round(humanLevels.reduce((sum,n)=>sum+n,0)/humanLevels.length) : null;
      if(room.queueMode==='RANKED_3V3' && lobbyLevel!==null)
        room.mobaSim.epicAwareness=getBotSkill(lobbyLevel).objectiveAwareness;
      registerMobaBotTiers(
        room.mobaSim,
        room.participants.map(p=>({uid:p.uid, bountyElo:p.profile.bountyElo,
          level:room.queueMode==='RANKED_3V3' ? lobbyLevel ?? undefined : undefined})),
        hashSeed(room.matchId)
      );
      room.mobaSnapshotCounter = 0;
      room.mobaDeltaEnc = { 1: new MobaDeltaEncoder(), 2: new MobaDeltaEncoder() };
      room.mobaLegacyLastMs = 0;
      mobaRooms.add(room);
      ensureMobaLoop();
      for (let i = 0; i < room.mobaSim.heroes.length; i++) {
        const mh = room.mobaSim.heroes[i];
        const part = room.participants.find((p) => p.uid === mh.uid);
        if (part) {
          part.actor.x = mh.x;
          part.actor.z = mh.z;
          part.actor.facingYaw = mh.facingYaw;
          if (!part.isBot && !part.client) {
            part.disconnectedAtMs = part.disconnectedAtMs ?? nowMs;
            room.mobaSim.setHeroConnected(part.uid, false, nowMs - 8_000);
          }
        }
      }
    }
    initializeModeSubState(room);

    let hasTeam1Human = false;
    let hasTeam2Human = false;
    for (let i = 0; i < room.participants.length; i++) {
      const p = room.participants[i];
      if (!p.isBot) {
        if (p.team === 2) hasTeam2Human = true;
        else hasTeam1Human = true;
      }
    }

    const encodedTeam1 = hasTeam1Human
      ? JSON.stringify(buildMatchStartPacketForTeam(room, 1) satisfies ServerWsPacket)
      : '';

    const encodedTeam2 = hasTeam2Human
      ? JSON.stringify(buildMatchStartPacketForTeam(room, 2) satisfies ServerWsPacket)
      : '';

    const frameTeam1 = encodedTeam1 ? encodeWsTextFrame(encodedTeam1, false) : undefined;
    const frameTeam2 = encodedTeam2 ? encodeWsTextFrame(encodedTeam2, false) : undefined;

    broadcastSentSockets.clear();
    try {
      for (let i = 0; i < room.participants.length; i++) {
        const p = room.participants[i];
        if (p.isBot) continue;
        const payloadStr = p.team === 2 ? encodedTeam2 : encodedTeam1;
        if (payloadStr) {
          sendEncodedToParticipant(
            p,
            payloadStr,
            false,
            broadcastSentSockets,
            p.team === 2 ? frameTeam2 : frameTeam1
          );
        }
      }
    } finally {
      broadcastSentSockets.clear();
    }
    if (room.relayState) {
      broadcastRelayState(room, nowMs);
    }
    syncVoiceRosterForRoom(room);
  };

  const concludeRoomMatch = async (room: ActiveRoom, winningTeam: 1 | 2) => {
    if (room.phase === 'FINISHED') return;
    room.phase = 'FINISHED';
    syncRoomBucketIndex(room);

    if (worker) {
      room.workerResult?.(winningTeam);
      return;
    }
    const scores = room.regionStats ?? room.mobaSim?.heroes;
    let mvpUid: string | undefined;
    if (scores) {
      mvpUid = selectMatchMvpUid(scores, winningTeam);
    } else if (room.bossRaid && room.bossRaid.dpsBoard.length > 0) {
      const sorted = [...room.bossRaid.dpsBoard].sort((a, b) => b.damage - a.damage);
      mvpUid = sorted[0]?.uid;
    } else {
      const winningMembers = room.participants.filter((p) => p.team === winningTeam);
      if (winningMembers.length >= 2) {
        const sortedTeam = [...winningMembers].sort(
          (a, b) => b.actor.damageDealt - a.actor.damageDealt
        );
        mvpUid = sortedTeam[0]?.uid;
      }
    }

    // Trận phòng riêng/đấu thường (không ghép qua hàng chờ rank), trận có bot, hoặc bị gắn cờ anti-cheat (>20 vi phạm)
    // KHÔNG cộng/trừ sao xếp hạng (vẫn mời bạn, đấu đủ 1v1/2v2/3v3 và nhận Berry/EXP bình thường).
    const isBotIncluded = room.participants.some((p) => p.isBot);
    const isUnrankedPrivateRoom = Boolean(room.isPrivate && !room.matchedViaQueue);
    const isRankedQueue =
      !isUnrankedPrivateRoom &&
      !room.rankedInvalidated &&
      !(room.mode === 'RANKED_3V3' && isBotIncluded) &&
      !(room.autoFillBots && isBotIncluded) &&
      (room.queueMode === 'RANKED_1V1' ||
        room.queueMode === 'RANKED_1V1_TEAM_RELAY' ||
        room.queueMode === 'TREASURE_RUSH_2V2' ||
        room.queueMode === 'RANKED_3V3');

    const teamHasAbandoner: Record<1 | 2, boolean> = { 1: false, 2: false };
    if (scores) {
      for (const mh of scores) {
        if (mh.abandoned) teamHasAbandoner[mh.team] = true;
      }
    }

    const report: MatchReport = {
      winner: winningTeam,
      seconds: Math.round(room.mobaSim?.elapsedSec ?? Math.max(0, Date.now() - (room.startedAtMs || Date.now())) / 1000),
      mvpUid,
      lines: room.participants.map((p) => {
        const seat = { name: p.profile.username, isBot: p.isBot, slot: p.slot };
        const h = scores?.find((s) => s.uid === p.uid);
        if (h) return riftLine({ ...h, fighterId: p.fighterId }, seat);
        const raid = room.bossRaid?.dpsBoard.find((d) => d.uid === p.uid);
        const rivals = room.participants.filter((o) => o.team !== p.team);
        return {
          uid: p.uid,
          ...seat,
          team: p.team,
          fighterId: p.fighterId,
          formIndex: p.actor.formIndex,
          damage: Math.round(raid?.damage ?? p.actor.damageDealt),
          taken: rivals.length === 1 ? Math.round(rivals[0].actor.damageDealt) : undefined,
          combo: p.actor.maxCombo,
        };
      }),
    };

    const settleParticipant = async (p: (typeof room.participants)[number]): Promise<void> => {
      if (p.isBot) return;
      const liveSocket = p.client ?? pickOpenClientForUid(p.uid);
      const mh = scores?.find(h => h.uid === p.uid);
      const didWin =
        room.mode === 'COOP_BOSS_RAID' ? winningTeam === 1 : p.team === winningTeam;
      const isMvp = Boolean(mvpUid === p.uid && didWin);
      const rival =
        room.participants.find((other) => other.team !== p.team) ?? room.participants[0];

      const userBefore = liveOpsStore.getSnapshot().users[p.uid];
      const currentRp = isRankedQueue
        ? normalizeRankedRp(userBefore?.rankedRp)[room.queueMode as RankedQueueMode]
        : 0;

      const lossMitigationFactor =
        !didWin && room.mode === 'RANKED_3V3' && teamHasAbandoner[p.team] && !mh?.abandoned
          ? 0.5
          : 1;

      const settlement = await settleMatchForPlayer({
        matchId: room.matchId,
        roomCode: room.roomCode,
        uid: p.uid,
        mode: room.mode,
        didWin,
        opponentBounty: rival?.profile.bountyElo ?? p.profile.bountyElo,
        damageDealt: mh ? Math.max(p.actor.damageDealt, mh.heroDamage + mh.towerDamage) : p.actor.damageDealt,
        maxCombo: p.actor.maxCombo,
        isMvp,
        lossMitigationFactor,
        // Friends in a private room may play as often as they like, so it moves neither stars nor shells.
        ranked: isUnrankedPrivateRoom ? false : undefined,
        heroId: p.fighterId,
        seconds: report.seconds,
        online: !isUnrankedPrivateRoom && !mh?.abandoned,
      });

      if (settlement && isRankedQueue) {
        const rkMode = room.queueMode as RankedQueueMode;
        const winStreak = liveOpsStore.getSnapshot().users[p.uid]?.winStreak ?? 0;
        const rankedOutcome = applyRankedMatchOutcome(currentRp, {
          didWin,
          winStreak,
          isMvp,
          damageDealt: mh ? Math.max(p.actor.damageDealt, mh.heroDamage) : p.actor.damageDealt,
          mode: rkMode,
          lossMitigationFactor,
        });
        await liveOpsStore.runAtomic((db) => {
          const u = db.users[p.uid];
          if (!u) return;
          u.rankedRp = normalizeRankedRp(u.rankedRp);
          u.rankedRp[rkMode] = rankedOutcome.newRp;
        });
        settlement.rankedRpDelta = rankedOutcome.delta;
        settlement.newRankedRp = rankedOutcome.newRp;
        (
          settlement as MatchSettlementPayload & { rankedOutcome?: RankedMatchOutcome }
        ).rankedOutcome = rankedOutcome;
      }

      if (settlement) {
        const masteryGain = recordMatchHistoryForUser(p.uid, {
          matchId: room.matchId,
          mode: room.mode,
          modeLabelVi: formatMatchModeLabelVi(room.mode),
          didWin,
          isMvp,
          heroId: p.fighterId,
          opponentName: rival?.profile.username ?? 'Đối Thủ Đại Hải Trình',
          opponentHeroId: rival?.fighterId ?? 'kaido',
          damageDealt: Math.round(p.actor.damageDealt),
          maxCombo: p.actor.maxCombo,
          bountyDelta: settlement.bountyDelta,
          hasBots: !room.participants.some((o) => o.team !== p.team && !o.isBot),
        });
        if (masteryGain > 0) {
          const points = liveOpsStore.getSnapshot().users[p.uid]?.heroMastery?.[p.fighterId]?.points ?? masteryGain;
          settlement.mastery = { heroId: p.fighterId, gain: masteryGain, points };
        }

        if (liveSocket) {
          sendPacket(liveSocket.ws, {
            type: 'match_settled',
            settlement: { ...settlement, report },
          });
        }
      }

      const bucket = clientsByUid.get(p.uid);
      if (bucket) {
        for (const c of bucket) {
          if (c.roomCode === room.roomCode) {
            c.roomCode = null;
          }
        }
      }
    };

    // Isolate each player's settlement: one failing store write must not skip the other
    // players' rewards nor leave the FINISHED room (and its sim/bots) leaked in `rooms`.
    try {
      for (const p of room.participants) {
        try {
          await settleParticipant(p);
        } catch (err) {
          console.error(
            `[concludeRoomMatch] settlement failed room=${room.roomCode} uid=${p.uid}:`,
            err
          );
          const failedBucket = clientsByUid.get(p.uid);
          if (failedBucket) {
            for (const c of failedBucket) {
              if (c.roomCode === room.roomCode) c.roomCode = null;
            }
          }
        }
      }
    } finally {
      deleteRoom(room.roomCode);
    }
  };

  const shortenBotDraftTurn = (room: ActiveRoom, nowMs: number) => {
    const turn = MOBA_DRAFT_TURNS[room.draftTurnIndex ?? 0];
    const botTurn = turn?.slots.every((slot) =>
      room.participants.some((p) => p.slot === slot && p.isBot)
    );
    if (botTurn) room.draftEndsAtMs = nowMs + DEMO_BOT_TURN_MS;
  };

  const toMapDuelNetState = (room: ActiveRoom): MapDuelNetState | undefined => {
    const duel = room.mapDuel;
    if (!duel) return undefined;
    return {
      captain1Uid: duel.captainUid[1],
      captain2Uid: duel.captainUid[2],
      round: duel.round,
      ready1: Boolean(duel.throws[1]),
      ready2: Boolean(duel.throws[2]),
      lastRound: duel.lastRound,
      revealing: duel.revealUntilMs > 0,
      winnerTeam: duel.winner,
      pickedMap: room.mobaMapTheme ?? null,
    };
  };

  const beginMapDuel = (room: ActiveRoom, nowMs: number): void => {
    // Bots lock their hero in their own turn: only then the bans and their teammates' heroes are known.
    for (const p of room.participants) if (p.isBot) p.draftLocked = false;
    room.draftStage = 'MAP_RPS';
    room.mobaMapTheme = undefined;
    room.mapDuel = {
      captainUid: {
        1: pickTeamCaptain(room.participants, 1, room.hostUid),
        2: pickTeamCaptain(room.participants, 2, room.hostUid),
      },
      round: 1,
      throws: {},
      lastRound: null,
      winner: null,
      botActsAtMs: nowMs + MAP_DUEL_TIMING.botThrowMs,
      revealUntilMs: 0,
    };
    room.draftEndsAtMs = nowMs + MAP_DUEL_TIMING.throwMs;
  };

  const isBotCaptain = (room: ActiveRoom, team: 1 | 2): boolean => {
    const uid = room.mapDuel?.captainUid[team];
    return room.participants.find((p) => p.uid === uid)?.isBot ?? true;
  };

  const submitMapThrow = (room: ActiveRoom, team: 1 | 2, hand: RpsThrow, nowMs: number): void => {
    const duel = room.mapDuel;
    if (!duel || room.draftStage !== 'MAP_RPS' || duel.revealUntilMs > 0 || duel.throws[team]) return;
    duel.throws[team] = hand;
    const team1 = duel.throws[1];
    const team2 = duel.throws[2];
    if (team1 && team2) {
      const winner = judgeRps(team1, team2);
      duel.lastRound = { team1, team2, winner };
      duel.winner =
        winner !== 0
          ? winner
          : duel.round >= MAP_DUEL_TIMING.maxTies
            ? ((crypto.randomInt(0, 2) + 1) as 1 | 2)
            : null;
      duel.revealUntilMs = nowMs + MAP_DUEL_TIMING.revealMs;
      room.draftEndsAtMs = duel.revealUntilMs;
    }
    room.lastActivityAtMs = nowMs;
    emitDraftState(room, false);
  };

  const submitMapPick = (room: ActiveRoom, mapTheme: MobaMapThemeId, nowMs: number): void => {
    const duel = room.mapDuel;
    if (!duel || room.draftStage !== 'MAP_PICK' || room.mobaMapTheme) return;
    room.mobaMapTheme = mapTheme;
    duel.revealUntilMs = nowMs + MAP_DUEL_TIMING.pickRevealMs;
    room.draftEndsAtMs = duel.revealUntilMs;
    room.lastActivityAtMs = nowMs;
    emitDraftState(room, false);
  };

  const tickMapDuel = (room: ActiveRoom, nowMs: number): void => {
    const duel = room.mapDuel;
    if (!duel) {
      beginMapDuel(room, nowMs);
      return;
    }
    if (duel.revealUntilMs > 0) {
      if (nowMs < duel.revealUntilMs) return;
      duel.revealUntilMs = 0;
      if (room.draftStage === 'MAP_PICK') {
        room.draftStage = 'BAN_PICK';
        room.draftTurnIndex = 0;
        room.draftEndsAtMs = nowMs + MOBA_DRAFT_TURNS[0].durationSec * 1000;
        shortenBotDraftTurn(room, nowMs);
      } else if (duel.winner) {
        room.draftStage = 'MAP_PICK';
        duel.botActsAtMs = nowMs + MAP_DUEL_TIMING.botPickMs;
        room.draftEndsAtMs = nowMs + MAP_DUEL_TIMING.pickMs;
      } else {
        duel.round += 1;
        duel.throws = {};
        duel.botActsAtMs = nowMs + MAP_DUEL_TIMING.botThrowMs;
        room.draftEndsAtMs = nowMs + MAP_DUEL_TIMING.throwMs;
      }
      emitDraftState(room, false);
      return;
    }
    const expired = nowMs >= room.draftEndsAtMs;
    const botsAct = nowMs >= duel.botActsAtMs;
    if (room.draftStage === 'MAP_PICK') {
      if (expired || (botsAct && isBotCaptain(room, duel.winner ?? 1))) {
        submitMapPick(room, MOBA_MAP_THEMES[crypto.randomInt(0, MOBA_MAP_THEMES.length)].id, nowMs);
      }
      return;
    }
    for (const team of [1, 2] as const) {
      if (!duel.throws[team] && (expired || (botsAct && isBotCaptain(room, team)))) {
        submitMapThrow(room, team, RPS_THROWS[crypto.randomInt(0, RPS_THROWS.length)], nowMs);
      }
    }
  };

  const startDraftRoom = (
    mode: OnlineQueueMode,
    participants: RoomParticipant[],
    customCode?: string,
    autoFillBots = false
  ) => {
    let roomCode = customCode ?? generateRoomCode();
    if (!customCode) {
      while (rooms.has(roomCode)) roomCode = generateRoomCode();
    }
    const nowMs = Date.now();
    const hostPart = participants.find((p) => !p.isBot) ?? participants[0];
    const isMoba3v3 = mode === 'RANKED_3V3';
    const room: ActiveRoom = {
      roomCode,
      matchId: nextEphemeralId('m'),
      mode,
      queueMode: mode,
      hostUid: hostPart?.uid ?? '',
      maxMembers: getSquadRoomMaxMembers(mode),
      autoFill: !isMoba3v3,
      autoFillBots,
      isQueuing: false,
      queuedAtMs: 0,
      isPrivate: Boolean(customCode),
      matchedViaQueue: !customCode,
      phase: 'DRAFT',
      stageId: isMoba3v3 ? 'grandline' : STAGES[crypto.randomInt(0, STAGES.length)],
      createdAtMs: nowMs,
      lastActivityAtMs: nowMs,
      draftEndsAtMs: nowMs + RANKED_FAIR_PLAY_CAPS.draftDurationSeconds * 1000,
      draftStage: 'HERO_PICK',
      draftTurnIndex: 0,
      bannedFighterIds: [],
      banHistory: [],
      shipDraftEndsAtMs: 0,
      botShipVoteAtMs: 0,
      botShipAutoLockAtMs: 0,
      startedAtMs: 0,
      serverTick: 0,
      tickOffset: ++roomTickSeq,
      snapshotDirty: false,
      participants,
      participantByUid: new Map(participants.map((p) => [p.uid, p])),
      actorRefs: participants.map((p) => p.actor),
      shipVotes: {},
      selectedTeamShipId: hostPart?.profile.equippedShipId ?? DEFAULT_STARTER_SHIP_ID,
      selectedTeamShipLevel: clampShipLevel(hostPart?.profile.equippedShipLevel ?? 1),
      shipChatMessages: [],
      team1ShipId:
        hostPart?.profile.equippedShipId && isValidShipId(hostPart.profile.equippedShipId)
          ? hostPart.profile.equippedShipId
          : DEFAULT_STARTER_SHIP_ID,
      team1ShipLevel: clampShipLevel(hostPart?.profile.equippedShipLevel ?? 1),
      team1ShipLocked: false,
      team1ShipRandomized: false,
      team1ShipTouched: false,
      team2ShipId: DEFAULT_STARTER_SHIP_ID,
      team2ShipLevel: 1,
      team2ShipLocked: false,
      team2ShipRandomized: false,
      team2ShipTouched: false,
      team1ShipVotes: {},
      team2ShipVotes: {},
      team1ShipChat: [],
      team2ShipChat: [],
    };
    for (const p of participants) {
      p.votedShipId = null;
    }
    if (isMoba3v3) beginMapDuel(room, nowMs);
    deduplicateTeamFighters(room);
    syncTeamTagSquadLineup(room);
    recomputeTeamShip(room, 1);
    recomputeTeamShip(room, 2);
    for (const p of participants) {
      if (p.client) {
        dequeueClient(p.client);
        p.client.roomCode = roomCode;
      }
    }
    registerRoom(room);
    emitDraftState(room, false);
    syncVoiceRosterForRoom(room);
  };

  const sendPacketToUid = (
    uid: string,
    packet: ServerWsPacket | Record<string, unknown>,
    volatile = false
  ) => {
    const bucket = clientsByUid.get(uid);
    if (!bucket) return;
    for (const c of bucket) {
      sendPacket(c.ws, packet, volatile);
    }
  };

  const broadcastRawToTeam = (
    room: ActiveRoom,
    team: 1 | 2,
    raw: string,
    volatile = true,
    excludeUid?: string,
    isPureAscii = false
  ) => {
    const maxBuf = volatile ? VOLATILE_MAX_BUFFERED : CRITICAL_MAX_BUFFERED;
    let frame: Buffer | null = null;
    for (let i = 0; i < room.participants.length; i++) {
      const target = room.participants[i];
      if (target.isBot || target.team !== team || (excludeUid && target.uid === excludeUid)) {
        continue;
      }
      if (target.client?.ws && isSocketReceptiveFast(target.client.ws, maxBuf)) {
        if (!frame) frame = encodeWsTextFrame(raw, isPureAscii);
        writePreFramedToSocket(target.client.ws, frame, raw, maxBuf);
      }
    }
  };

  // Synchronous fan-out only. Do not retain clients between ticks.
  const snapshotRecipients: ConnectedClient[] = [];
  /**
   * Sends the per-team MOBA snapshot. Clients that opted in (`moba_net_caps`) get compact
   * `moba_snapshot_delta` packets every call (30 Hz) with a full `moba_snapshot` on `forceFull`;
   * everyone else keeps receiving the legacy full-shape snapshot at <=10 Hz (`legacyDue`).
   */
  const sendMobaTeamSnapshots = (
    room: ActiveRoom,
    forceFull: boolean,
    nowMs: number,
    legacyDue = true
  ) => {
    if (!room.mobaSim) return;
    for (const team of [1, 2] as const) {
      let wantLegacy = false;
      let wantDelta = false;
      let recovering = false;
      snapshotRecipients.length = 0;
      for (const p of room.participants) {
        const c = p.client;
        if (p.isBot || p.team !== team || !c?.ws) continue;
        if (!c.mobaDelta && !legacyDue && !forceFull) continue;
        const limit = c.mobaDelta && c.mobaNeedsFull ? MOBA_RECOVERY_MAX_BUFFERED : VOLATILE_MAX_BUFFERED;
        if (!isSocketReceptiveFast(c.ws, limit)) {
          if (c.mobaDelta) c.mobaNeedsFull = true;
          mobaMetrics.slowSkips++;
          continue;
        }
        snapshotRecipients.push(c);
        if (!c.mobaDelta) wantLegacy = true;
        else if (c.mobaNeedsFull) recovering = true;
        else wantDelta = true;
      }
      if (!snapshotRecipients.length) continue;
      const snap = room.mobaSim.buildTeamSnapshot(team, forceFull, nowMs);
      let legacyRaw: string | null = null;
      let legacyFrame: Buffer | null = null;
      let deltaRaw: string | null = null;
      let deltaFrame: Buffer | null = null;
      // v2 clients get the compact form of the same delta (one encoder step serves both).
      let compactRaw: string | null = null;
      let compactFrame: Buffer | null = null;
      let deltaPkt: ReturnType<MobaDeltaEncoder['encode']> | null = null;
      let enc: MobaDeltaEncoder | null = null;
      if (wantDelta || recovering) {
        enc = (room.mobaDeltaEnc ??= { 1: new MobaDeltaEncoder(), 2: new MobaDeltaEncoder() })[team];
        // Flush throttled minion motion so a recovering peer and its teammates
        // see the same baseline, without forcing a full frame on healthy peers.
        if (forceFull || !wantDelta) enc.syncFull(snap);
        else deltaPkt = enc.encode(snap, recovering);
      }
      if (wantLegacy) legacyRaw = JSON.stringify(snap);
      let fullRaw: string | null = null;
      let fullFrame: Buffer | null = null;
      for (const c of snapshotRecipients) {
        const ws = c.ws;
        if (!c.mobaDelta) {
          legacyFrame ??= encodeWsTextFrame(legacyRaw!, false);
          writePreFramedToSocket(ws, legacyFrame, legacyRaw!, VOLATILE_MAX_BUFFERED);
          continue;
        }
        let sent: boolean;
        if (forceFull || c.mobaNeedsFull) {
          fullRaw ??= snap.fullSync && legacyRaw ? legacyRaw : JSON.stringify({ ...snap, fullSync: true });
          fullFrame ??= encodeWsTextFrame(fullRaw, false);
          sent = writePreFramedToSocket(ws, fullFrame, fullRaw, VOLATILE_MAX_BUFFERED);
          if (sent && c.mobaNeedsFull && !forceFull) mobaMetrics.recoveryFulls++;
        } else {
          if (c.mobaDeltaV2 && compactRaw === null) {
            const compact = enc!.compact(deltaPkt!);
            compactRaw = compact ? JSON.stringify(compact) : '';
          }
          if (c.mobaDeltaV2 && compactRaw) {
            compactFrame ??= encodeWsTextFrame(compactRaw, false);
            sent = writePreFramedToSocket(ws, compactFrame, compactRaw, VOLATILE_MAX_BUFFERED);
          } else {
            deltaRaw ??= JSON.stringify(deltaPkt);
            deltaFrame ??= encodeWsTextFrame(deltaRaw, false);
            sent = writePreFramedToSocket(ws, deltaFrame, deltaRaw, VOLATILE_MAX_BUFFERED);
          }
        }
        c.mobaNeedsFull = !sent;
      }
      snapshotRecipients.length = 0;
    }
    room.mobaSim.clearRemovedMinionBuffer();
  };

  const mobaCorkScratch: WsInternalSocket[] = [];
  /** One authoritative 30 Hz step of every active RANKED_3V3 room (own drift-corrected timer). */
  /** Bots of a team with a human on it greet, call their lane and comment on what just happened. */
  const talkAboutMatch = (room: ActiveRoom, events: readonly MobaEventNetPayload[], tick: number, nowMs: number): void => {
    const secondTick = tick % 30 === 0;
    if (tick !== 1 && events.length === 0 && !secondTick) return;
    for (const team of [1, 2] as const) {
      if (!hasHumanOnTeam(room, team)) continue;
      const mem = botChatOf(room, team, nowMs);
      if (tick === 1) {
        mem.pending = [];
        botChatter.matchStart(mem, botTalkers(room, team), nowMs);
      }
      for (const ev of events) {
        if (ev.kind !== 'hero_kill' && ev.kind !== 'tower_destroyed' && ev.kind !== 'monster_slain') continue;
        const boss = ev.detailKey === 'kraken' || ev.detailKey === 'sea_king';
        botChatter.matchEvent(mem, botTalkers(room, team), { ...ev, mine: ev.team === team, boss }, nowMs);
      }
    }
    if (secondTick) tickBotChat(room, nowMs);
  };

  let pressureTicks = 0;
  let quietTicks = 0;
  const onMobaTick = (nowMs: number, dt: number): boolean | void => {
    const tickStart = performance.now();
    for (const room of mobaRooms) {
      const sim = room.mobaSim;
      if (room.phase !== 'ACTIVE' || !sim) {
        mobaRooms.delete(room);
        continue;
      }
      room.serverTick++;
      try {
        sim.tick(dt, nowMs);
      } catch (err) {
        // One broken room must not starve every other MOBA room sharing this timer.
        if (room.serverTick % 300 === 1) {
          console.error(`[mobaTick] sim.tick threw in room ${room.roomCode}:`, err);
        }
        continue;
      }
      const parts = room.participants;
      const botUids = (room.mobaBotUidsScratch ??= []);
      botUids.length = 0;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (p.isBot || (p.disconnectedAtMs !== null && sim.isHeroBotTakeover(p.uid, nowMs))) {
          botUids.push(p.uid);
        }
      }
      driveMobaBots(sim, botUids, dt, nowMs);
      const mobaEvents = sim.drainEvents();
      const corked = corkRoomSockets(parts, mobaCorkScratch);
      try {
        for (let ei = 0; ei < mobaEvents.length; ei++) {
          broadcastToRoom(room, { type: 'moba_event', event: mobaEvents[ei] }, false);
        }
        // Every player's own damage and gold numbers (ultimate pulses, burns, shared gold).
        for (let i = 0; i < parts.length; i++) {
          if (parts[i].isBot) continue;
          const lines = sim.takeFeed(parts[i].uid);
          if (lines) sendPacketToUid(parts[i].uid, { type: 'moba_feed', lines });
        }
        const counter = (room.mobaSnapshotCounter = (room.mobaSnapshotCounter ?? 0) + 1);
        if (botUids.length > 0) talkAboutMatch(room, mobaEvents, counter, nowMs);
        const forceFull = counter === 1 || (counter + room.tickOffset) % MOBA_FULL_SNAPSHOT_EVERY_TICKS === 0;
        const phase = (counter + room.tickOffset) % 3;
        let legacyDue = phase === 0;
        if (!legacyDue && mobaEvents.length > 0 && nowMs - (room.mobaLegacyLastMs ?? 0) >= 50) {
          legacyDue = true;
        }
        if (legacyDue) room.mobaLegacyLastMs = nowMs;
        // Under sustained load defer one in three quiet frames only. Commands,
        // event delivery, simulation steps and the legacy stream retain their cadence.
        if (mobaMetrics.reducedRate && phase === 2 && !forceFull && !legacyDue &&
            mobaEvents.length === 0 && sim.winningTeam === null) {
          mobaMetrics.deferredSnapshots++;
        } else {
          sendMobaTeamSnapshots(room, forceFull, nowMs, legacyDue);
        }
      } finally {
        uncorkSockets(corked);
      }
      if (sim.winningTeam !== null) {
        mobaRooms.delete(room);
        void concludeRoomMatch(room, sim.winningTeam);
      }
    }
    if (tickStart - lastMobaTick > 2000) tickIndex = 0;
    lastMobaTick = performance.now();
    const tickMs = lastMobaTick - tickStart;
    tickSamples[tickIndex++ % tickSamples.length] = tickMs;
    if (tickMs > MOBA_TICK_INTERVAL_MS) mobaMetrics.overBudgetTicks++;
    pressureTicks = tickMs >= MOBA_TICK_INTERVAL_MS * 0.85 ? Math.min(8, pressureTicks + 1) : Math.max(0, pressureTicks - 1);
    quietTicks = tickMs < MOBA_TICK_INTERVAL_MS * 0.65 ? quietTicks + 1 : 0;
    if (pressureTicks >= 8) mobaMetrics.reducedRate = true;
    if (quietTicks >= 60) mobaMetrics.reducedRate = false;
    if (mobaRooms.size === 0) {
      pressureTicks = quietTicks = 0;
      mobaMetrics.reducedRate = false;
      mobaLoop = null;
      return false; // stop the timer; ensureMobaLoop() restarts it for the next match
    }
  };
  const ensureMobaLoop = () => {
    if (mobaLoop?.running) return;
    mobaLoop = startDriftTimer(MOBA_TICK_INTERVAL_MS, onMobaTick);
  };

  const emitReadyCheckState = (
    rc: PendingReadyCheck,
    status: 'PENDING' | 'ACCEPTED' | 'CANCELLED',
    reason?: string,
    nowMs = Date.now()
  ) => {
    const secondsRemaining = Math.max(0, Math.ceil((rc.expiresAtMs - nowMs) / 1000));
    const acceptedUids = Array.from(rc.acceptedUids);
    for (let i = 0; i < rc.roster.length; i++) {
      const m = rc.roster[i];
      sendPacketToUid(m.uid, {
        type: 'match_ready_check',
        checkId: rc.checkId,
        mode: rc.mode,
        secondsRemaining,
        acceptedCount: acceptedUids.length,
        requiredCount: 10,
        acceptedUids,
        yourAccepted: rc.acceptedUids.has(m.uid),
        status,
        ...(reason ? { reason } : {}),
      });
    }
  };

  const cancelReadyCheck = (
    rc: PendingReadyCheck,
    offenderUids: string[],
    reason: string,
    nowMs: number
  ) => {
    pendingReadyChecks.delete(rc.checkId);
    for (const m of rc.roster) {
      if (readyCheckByUid.get(m.uid) === rc) {
        readyCheckByUid.delete(m.uid);
      }
    }
    const offenderSet = new Set(offenderUids);
    const lockUntilMs = nowMs + MOBA_MAP_CONFIG.economy.readyDeclineLockSec * 1000;
    for (const uid of offenderSet) {
      ranked3v3LockUntilByUid.set(uid, lockUntilMs);
    }

    emitReadyCheckState(rc, 'CANCELLED', reason, nowMs);

    // Return all non-offender players cleanly to queue preserving original queuedAtMs!
    const restoredWaitingRooms = new Set<string>();
    for (const m of rc.roster) {
      if (offenderSet.has(m.uid)) continue;
      if (m.originWaitingRoomCode) {
        const wRoom = rooms.get(m.originWaitingRoomCode);
        if (wRoom && wRoom.phase === 'WAITING_PRIVATE') {
          const allPartyGood = wRoom.participants.every(
            (p) => p.isBot || !offenderSet.has(p.uid)
          );
          if (allPartyGood && !restoredWaitingRooms.has(wRoom.roomCode)) {
            restoredWaitingRooms.add(wRoom.roomCode);
            wRoom.isQueuing = true;
            wRoom.queuedAtMs = m.queuedAtMs;
            syncRoomBucketIndex(wRoom);
            emitPrivateRoomReady(wRoom, nowMs);
            continue;
          }
        }
      }
      const c = pickOpenClientForUid(m.uid);
      if (c && c.ws.readyState === WebSocket.OPEN && !c.roomCode) {
        enqueueClient(c, 'RANKED_3V3', m.queuedAtMs);
      }
    }
  };

  const launchMobaDraftFromReadyCheck = (rc: PendingReadyCheck, nowMs: number) => {
    pendingReadyChecks.delete(rc.checkId);
    for (const m of rc.roster) {
      if (readyCheckByUid.get(m.uid) === rc) {
        readyCheckByUid.delete(m.uid);
      }
      if (m.originWaitingRoomCode) {
        const wRoom = rooms.get(m.originWaitingRoomCode);
        if (wRoom && wRoom.phase === 'WAITING_PRIVATE') {
          rooms.delete(wRoom.roomCode);
          queuingWaitingRooms.delete(wRoom);
          for (const wp of wRoom.participants) {
            if (wp.client && wp.client.roomCode === wRoom.roomCode) {
              wp.client.roomCode = null;
            }
          }
        }
      }
    }

    const roster: RoomParticipant[] = [];
    for (const m of rc.roster) {
      const c = pickOpenClientForUid(m.uid);
      const part = createHumanParticipantForUid(m.uid, c, m.slot, m.team, {
        fighterId: m.fighterId,
        squadIds: [m.fighterId, m.fighterId, m.fighterId],
        skinId: m.skinId,
      });
      if (part) {
        part.draftLocked = false;
        roster.push(part);
      }
    }
    if (roster.length < 10) return;
    roster.sort((a, b) => a.slot - b.slot);
    emitReadyCheckState(rc, 'ACCEPTED', undefined, nowMs);
    startDraftRoom('RANKED_3V3', roster);
  };

  const advanceMobaDraftTurn = (room: ActiveRoom, nowMs: number) => {
    if (room.mode !== 'RANKED_3V3' || room.phase !== 'DRAFT') return;
    const turnIdx = room.draftTurnIndex ?? 0;
    const nextIdx = turnIdx + 1;
    if (nextIdx >= MOBA_DRAFT_TURNS.length) {
      for (let i = 0; i < room.participants.length; i++) {
        room.participants[i].draftLocked = true;
      }
      launchRoomMatch(room);
      return;
    }
    room.draftTurnIndex = nextIdx;
    room.draftEndsAtMs = nowMs + MOBA_DRAFT_TURNS[nextIdx].durationSec * 1000;
    room.lastActivityAtMs = nowMs;
    shortenBotDraftTurn(room, nowMs);
    emitDraftState(room, false);
  };

  /** The bots of this turn lock in; a hero that is banned, taken or of a rank that makes the teams uneven is swapped first. */
  const lockBotPicks = (room: ActiveRoom, turn: MobaDraftTurnStep): void => {
    const banned = room.bannedFighterIds ?? [];
    for (const slot of turn.slots) {
      const bot = room.participants.find((p) => p.slot === slot && p.isBot && !p.draftLocked);
      if (!bot) continue;
      // What a person on the team is looking at right now counts as taken too.
      const mates = room.participants
        .filter((p) => p.team === bot.team && p !== bot && (p.draftLocked || !p.isBot))
        .map((p) => p.fighterId);
      const foes = room.participants
        .filter((p) => p.team !== bot.team && (p.draftLocked || !p.isBot))
        .map((p) => p.fighterId);
      if (!canPickFighterInMobaDraft(bot.fighterId, banned, mates) || !evenRanks(ALL_FIGHTER_IDS, mates, foes).includes(bot.fighterId)) {
        const others = room.participants.filter((p) => p !== bot).map((p) => p.fighterId);
        const hero = pickMobaBotHero(mates, others, banned, foes);
        bot.fighterId = hero;
        bot.actor.fighterId = hero;
        bot.squadIds = [hero, hero, hero];
      }
      bot.draftLocked = true;
    }
  };

  const autoCompleteExpiredMobaDraftTurn = (room: ActiveRoom, nowMs: number) => {
    const turnIdx = room.draftTurnIndex ?? 0;
    const turn = MOBA_DRAFT_TURNS[turnIdx];
    if (!turn) {
      launchRoomMatch(room);
      return;
    }
    room.bannedFighterIds ??= [];
    room.banHistory ??= [];

    if (turn.phase === 'BAN') {
      // Auto-ban first available high-priority hero if slot timed out without banning
      const slotNum = turn.slots[0];
      const alreadyBannedThisSlot = room.banHistory.some((b) => b.slot === slotNum);
      if (!alreadyBannedThisSlot) {
        const defaultBans: FighterId[] = ['luffy_post_ts', 'kaido', 'loki_elbaf', 'shanks_crimson', 'roger_king'];
        const wanted = room.participants
          .filter((p) => p.team === turn.team && !p.isBot)
          .map((p) => p.fighterId);
        const open = defaultBans.filter(
          (id) => !room.bannedFighterIds!.includes(id) && !wanted.includes(id)
        );
        const pickBan = open[crypto.randomInt(0, Math.max(1, open.length))];
        if (pickBan) {
          room.bannedFighterIds.push(pickBan);
          room.banHistory.push({ slot: slotNum, team: turn.team, fighterId: pickBan });
        }
      }
      advanceMobaDraftTurn(room, nowMs);
      return;
    }

    lockBotPicks(room, turn);
    // PICK turn timeout: auto-pick random owned legal hero for each unlocked participant in turn.slots
    const dbUsers = liveOpsStore.getSnapshot().users;
    for (let s = 0; s < turn.slots.length; s++) {
      const slotNum = turn.slots[s];
      const p = room.participants.find((part) => part.slot === slotNum);
      if (!p || p.draftLocked) continue;

      const user = dbUsers[p.uid];
      const sameTeamLocked = room.participants
        .filter((other) => other.team === p.team && other.slot !== p.slot && other.draftLocked)
        .map((other) => other.fighterId);

      const candidates = ALL_FIGHTER_IDS.filter(
        (fid) =>
          (!user || isFighterPlayableByUser(user, fid)) &&
          canPickFighterInMobaDraft(fid, room.bannedFighterIds!, sameTeamLocked)
      );
      if (
        !canPickFighterInMobaDraft(p.fighterId, room.bannedFighterIds!, sameTeamLocked) &&
        candidates.length > 0
      ) {
        const chosen = candidates[crypto.randomInt(0, candidates.length)];
        p.fighterId = chosen;
        p.actor.fighterId = chosen;
        p.squadIds = [chosen, chosen, chosen];
      }
      p.draftLocked = true;
    }
    advanceMobaDraftTurn(room, nowMs);
  };

  // Matchmaker & Authoritative Room Simulation Loop (20 Hz = 50ms authoritative tick; direct combat_sync relays at 0ms hits / <=28ms movement!)
  let lastSimTickMs = Date.now();
  let lastDraftCheckAtMs = lastSimTickMs;
  let lastOneSecJobsAtMs = lastSimTickMs;
  let draftQuarterTick = 0;
  const simInterval = setInterval(function onSimTick() {
    const nowMs = Date.now();
    const dt = Math.min(0.1, Math.max(0.01, (nowMs - lastSimTickMs) / 1000));
    lastSimTickMs = nowMs;
    const isDraftCheckTick = nowMs - lastDraftCheckAtMs >= DRAFT_CHECK_INTERVAL_MS;
    if (isDraftCheckTick) {
      lastDraftCheckAtMs = nowMs;
      draftQuarterTick = (draftQuarterTick + 1) & 7;
    }
    const isOneSecTick = nowMs - lastOneSecJobsAtMs >= 1_000;
    if (isOneSecTick) {
      lastOneSecJobsAtMs = nowMs;
      // Expired ranked-3v3 queue locks would otherwise accumulate forever (one entry per decliner).
      if (ranked3v3LockUntilByUid.size > 0) {
        for (const [lockUid, lockUntil] of ranked3v3LockUntilByUid) {
          if (lockUntil <= nowMs) ranked3v3LockUntilByUid.delete(lockUid);
        }
      }
    }

    // 0. [BOT]s in waiting rooms and drafts chat like the other people there
    if (isOneSecTick) {
      for (const room of rooms.values()) {
        if (room.phase === 'WAITING_PRIVATE' || room.phase === 'DRAFT') tickBotChat(room, nowMs);
      }
    }

    // 1. Matchmaking Queue & Auto-Fill Waiting Rooms (every 1s)
    if (isOneSecTick) {
      // 1A-pre. Check active Ready Checks for RANKED_3V3 (10s window, 1s broadcast)
      if (pendingReadyChecks.size > 0) {
        for (const rc of [...pendingReadyChecks.values()]) {
          if (nowMs >= rc.expiresAtMs) {
            const offenders = rc.roster
              .filter((m) => !rc.acceptedUids.has(m.uid))
              .map((m) => m.uid);
            cancelReadyCheck(
              rc,
              offenders,
              'Hết thời gian xác nhận 10s — người chơi không sẵn sàng bị khóa hàng chờ 2 phút.',
              nowMs
            );
          } else {
            emitReadyCheckState(rc, 'PENDING', undefined, nowMs);
          }
        }
      }

      // 1A. Process ONLY active queuing Waiting Rooms (O(Q) instead of scanning all idle rooms!)
      if (queuingWaitingRooms.size > 0) {
        const queuedRoomsSnapshot = Array.from(queuingWaitingRooms);
        for (let rIdx = 0; rIdx < queuedRoomsSnapshot.length; rIdx++) {
          const room = queuedRoomsSnapshot[rIdx];
          if (room.phase !== 'WAITING_PRIVATE' || !room.isQueuing) {
            queuingWaitingRooms.delete(room);
            continue;
          }
          if (!rooms.has(room.roomCode)) {
            queuingWaitingRooms.delete(room);
            continue;
          }

          if (room.mode === 'RANKED_3V3') {
            // 1C below looks for ten people first; when time is up, meet other casual rooms, then add bots.
            if (room.autoFill && nowMs - room.queuedAtMs >= MOBA_ROOM_FILL_SECONDS * 1000) {
              pullWaitingClientsIntoQueuingRoom(room, nowMs);
              transitionPrivateRoomToDraft(room, nowMs);
            }
            continue;
          }

          pullWaitingClientsIntoQueuingRoom(room, nowMs);
          if (room.phase !== 'WAITING_PRIVATE') continue;

          const fullBlueprint = getModeSlotBlueprint(room.mode);
          let allSlotsFilled = true;
          for (let bIdx = 0; bIdx < fullBlueprint.length; bIdx++) {
            const neededSlot = fullBlueprint[bIdx].slot;
            let foundSlot = false;
            for (let pIdx = 0; pIdx < room.participants.length; pIdx++) {
              if (room.participants[pIdx].slot === neededSlot) {
                foundSlot = true;
                break;
              }
            }
            if (!foundSlot) {
              allSlotsFilled = false;
              break;
            }
          }
          const elapsedSec = Math.max(0, Math.floor((nowMs - room.queuedAtMs) / 1000));

          if (allSlotsFilled || elapsedSec >= SQUAD_AUTO_FILL_SECONDS) {
            transitionPrivateRoomToDraft(room, nowMs);
          } else {
            emitPrivateRoomReady(room, nowMs);
            broadcastToRoom(room, {
              type: 'queue_status',
              mode: room.mode,
              elapsedSec,
              estimatedBotBackfillSec: Math.max(0, SQUAD_AUTO_FILL_SECONDS - elapsedSec),
            });
          }
        }
      }

      // 1B. Standard Matchmaking Queues (1v1, 2v2, Boss Raid) — skip RANKED_3V3!
      for (let mIdx = 0; mIdx < ALL_QUEUE_MODES.length; mIdx++) {
        const mode = ALL_QUEUE_MODES[mIdx];
        if (mode === 'RANKED_3V3') continue;
        const modeSet = queuesByMode[mode];
        if (modeSet.size === 0) continue;

        const waiting: ConnectedClient[] = [];
        for (const c of modeSet) {
          if (!c.uid || c.roomCode || c.ws.readyState !== WebSocket.OPEN) {
            modeSet.delete(c);
            if (c.queuedMode === mode) c.queuedMode = null;
            continue;
          }
          waiting.push(c);
        }
        if (waiting.length === 0) continue;

        let cursor = 0;
        while (waiting.length - cursor >= 2) {
          const c1 = waiting[cursor++];
          const c2 = waiting[cursor++];
          const p1 = createHumanParticipant(c1, 1, 1);
          const p2Slot: MatchSlot = mode === 'RANKED_1V1_TEAM_RELAY' ? 4 : 2;
          const p2 = createHumanParticipant(
            c2,
            p2Slot,
            mode === 'COOP_BOSS_RAID' ? 1 : 2
          );
          if (p1 && p2) {
            const roster: RoomParticipant[] = [p1, p2];
            if (mode === 'COOP_BOSS_RAID') {
              roster.push(createSmartBotParticipant(3, 1, p1.profile.bountyElo));
            } else if (mode === 'TREASURE_RUSH_2V2') {
              roster.push(
                createSmartBotParticipant(3, 1, p1.profile.bountyElo),
                createSmartBotParticipant(4, 2, p2.profile.bountyElo)
              );
            } else if (mode === 'RANKED_1V1_TEAM_RELAY') {
              const blueprint = getModeSlotBlueprint(mode);
              for (let bIdx = 0; bIdx < blueprint.length; bIdx++) {
                const slotMeta = blueprint[bIdx];
                if (roster.some((r) => r.slot === slotMeta.slot)) continue;
                const teamUsed = new Set(
                  roster.filter((r) => r.team === slotMeta.team).map((r) => r.fighterId)
                );
                const avgBounty =
                  slotMeta.team === 1 ? p1.profile.bountyElo : p2.profile.bountyElo;
                roster.push(
                  createSmartBotParticipant(slotMeta.slot, slotMeta.team, avgBounty, teamUsed)
                );
              }
              roster.sort((a, b) => a.slot - b.slot);
            }
            startDraftRoom(
              mode,
              roster,
              undefined,
              Boolean(c1.autoFillBots || c2.autoFillBots)
            );
          } else {
            dequeueClient(c1);
            dequeueClient(c2);
          }
        }

        // Remaining solo player: emit queue status OR trigger 8-second Smart Yuka Bot Backfill (or instant if autoFillBots)!
        for (; cursor < waiting.length; cursor++) {
          const solo = waiting[cursor];
          const elapsedSec = Math.floor((nowMs - solo.queuedAtMs) / 1000);
          if (solo.autoFillBots || elapsedSec >= RANKED_FAIR_PLAY_CAPS.botBackfillSeconds) {
            const p1 = createHumanParticipant(solo, 1, 1);
            if (p1) {
              const roster: RoomParticipant[] = [p1];
              const blueprint = getModeSlotBlueprint(mode);
              for (let bIdx = 0; bIdx < blueprint.length; bIdx++) {
                const slotMeta = blueprint[bIdx];
                if (slotMeta.slot === 1) continue;
                const teamUsed =
                  mode === 'RANKED_1V1_TEAM_RELAY'
                    ? new Set(
                        roster.filter((r) => r.team === slotMeta.team).map((r) => r.fighterId)
                      )
                    : undefined;
                roster.push(
                  createSmartBotParticipant(
                    slotMeta.slot,
                    slotMeta.team,
                    p1.profile.bountyElo,
                    teamUsed
                  )
                );
              }
              startDraftRoom(mode, roster, undefined, Boolean(solo.autoFillBots));
            } else {
              dequeueClient(solo);
            }
          } else {
            sendPacket(solo.ws, {
              type: 'queue_status',
              mode,
              elapsedSec,
              estimatedBotBackfillSec: Math.max(
                0,
                RANKED_FAIR_PLAY_CAPS.botBackfillSeconds - elapsedSec
              ),
            });
          }
        }
      }

      // 1C. 10-Human Party Matchmaking for RANKED_3V3; solo waiters fall back to rank-matched [BOT] fill (see above).
      {
        const ranked3Set = queuesByMode.RANKED_3V3;
        if (DEMO_3V3_BOTS) {
          const demoQueue = [...ranked3Set].filter(
            (c) => c.uid && !c.roomCode && c.ws.readyState === WebSocket.OPEN
          );
          if (demoQueue.some((c) => nowMs - c.queuedAtMs >= DEMO_3V3_WAIT_MS)) {
            const roster: RoomParticipant[] = [];
            for (const slotMeta of getModeSlotBlueprint('RANKED_3V3')) {
              const human = demoQueue[roster.filter((p) => !p.isBot).length];
              const part = human ? createHumanParticipant(human, slotMeta.slot, slotMeta.team) : null;
              roster.push(
                part ?? createSeatBot('RANKED_3V3', slotMeta, INITIAL_BOUNTY_ELO, roster)
              );
            }
            if (roster.some((p) => !p.isBot)) startDraftRoom('RANKED_3V3', roster);
          }
        }
        const dbUsers = liveOpsStore.getSnapshot().users;
        const partyEntries: Array<
          QueuePartyEntry & {
            waitingRoomCode?: string;
            membersFull: Array<{
              uid: string;
              bountyElo: number;
              fighterId: FighterId;
              squadIds: [FighterId, FighterId, FighterId];
              skinId: string;
              client?: ConnectedClient | null;
            }>;
          }
        > = [];

        for (const c of ranked3Set) {
          if (!c.uid || c.roomCode || c.ws.readyState !== WebSocket.OPEN) {
            ranked3Set.delete(c);
            if (c.queuedMode === 'RANKED_3V3') c.queuedMode = null;
            continue;
          }
          if (readyCheckByUid.has(c.uid)) continue;
          if (nodes.length && !c.regionPing && nowMs - c.queuedAtMs < 3000) continue;
          const u = dbUsers[c.uid];
          const bountyElo = Math.max(INITIAL_BOUNTY_ELO, u?.bountyElo ?? INITIAL_BOUNTY_ELO);
          partyEntries.push({
            partyId: `solo_${c.uid}`,
            queuedAtMs: c.queuedAtMs || nowMs,
            members: [{ uid: c.uid, bountyElo }],
            membersFull: [
              {
                uid: c.uid,
                bountyElo,
                fighterId: c.fighterId,
                squadIds: c.squadIds,
                skinId: c.skinId,
                client: c,
              },
            ],
          });
        }

        for (const r of queuingWaitingRooms) {
          if (r.phase !== 'WAITING_PRIVATE' || !r.isQueuing || r.mode !== 'RANKED_3V3') {
            continue;
          }
          const humans = r.participants.filter((p) => !p.isBot && !readyCheckByUid.has(p.uid));
          if (humans.length === 0 || humans.length > 5) continue;
          partyEntries.push({
            partyId: `room_${r.roomCode}`,
            waitingRoomCode: r.roomCode,
            queuedAtMs: r.queuedAtMs || nowMs,
            members: humans.map((p) => ({
              uid: p.uid,
              bountyElo: p.profile.bountyElo,
            })),
            membersFull: humans.map((p) => ({
              uid: p.uid,
              bountyElo: p.profile.bountyElo,
              fighterId: p.fighterId,
              squadIds: p.squadIds,
              skinId: p.skinId,
              client: p.client,
            })),
          });
        }

        // Group parties by measured route first. Keep the existing rank/party
        // balancer within each pool. Open the pool after 10s for sparse regions.
        const pools = new Map<string, typeof partyEntries>();
        for (const e of partyEntries) {
          const route = commonRegion(nodes, e.membersFull.map(m => m.client?.regionPing), nowMs)?.region ?? 'home';
          const pool = pools.get(route);
          if (pool) pool.push(e);
          else pools.set(route,[e]);
        }
        const batch = {matches: [] as ReturnType<typeof matchRankedBatch>['matches'], cursor: 0};
        const claimed = new Set<string>();
        const deadline = performance.now() + 6;
        const pair = (pool: typeof partyEntries) => {
          if (batch.matches.length >= 32 || pool.length < 2) return;
          const group = pool.filter(e => e.members.every(m => !claimed.has(m.uid)));
          const result = matchRankedBatch(group, nowMs, rankedCursor,
            32 - batch.matches.length, Math.max(0,deadline - performance.now()));
          batch.cursor ||= result.cursor;
          for (const match of result.matches) {
            batch.matches.push(match);
            for (const e of [...match.team1Parties, ...match.team2Parties]) {
              for (const m of e.members) claimed.add(m.uid);
            }
          }
        };
        if (pools.size <= 1) pair(partyEntries);
        else {
          // Serve the oldest pool first even when the largest pool fills every turn.
          const entries = Array.from(pools.values()).map(pool => ({
            pool, oldest: pool.reduce((t,e) => Math.min(t,e.queuedAtMs), Infinity),
          })).sort((a,b) => a.oldest-b.oldest);
          for (const entry of entries) pair(entry.pool);
          if (nowMs - entries[0].oldest >= 10_000) pair(partyEntries);
        }
        rankedCursor = batch.cursor;
        const entryById = new Map(partyEntries.map(e => [e.partyId, e]));
        for (const matched of batch.matches) {
          const checkId = nextEphemeralId('rc');
          const rc: PendingReadyCheck = {
            checkId,
            mode: 'RANKED_3V3',
            createdAtMs: nowMs,
            expiresAtMs: nowMs + MOBA_MAP_CONFIG.economy.readyCheckDurationSec * 1000,
            team1Parties: matched.team1Parties,
            team2Parties: matched.team2Parties,
            roster: [],
            acceptedUids: new Set(),
          };

          let slotCounter1 = 1;
          for (const tp of matched.team1Parties) {
            const full = entryById.get(tp.partyId);
            if (!full) continue;
            if (full.waitingRoomCode) {
              const wr = rooms.get(full.waitingRoomCode);
              if (wr) {
                wr.isQueuing = false;
                syncRoomBucketIndex(wr);
              }
            }
            for (const mem of full.membersFull) {
              if (mem.client) dequeueClient(mem.client);
              rc.roster.push({
                uid: mem.uid,
                team: 1,
                slot: slotCounter1++ as MatchSlot,
                bountyElo: mem.bountyElo,
                fighterId: mem.fighterId,
                squadIds: mem.squadIds,
                skinId: mem.skinId,
                originWaitingRoomCode: full.waitingRoomCode,
                queuedAtMs: full.queuedAtMs,
              });
            }
          }

          let slotCounter2 = 6;
          for (const tp of matched.team2Parties) {
            const full = entryById.get(tp.partyId);
            if (!full) continue;
            if (full.waitingRoomCode) {
              const wr = rooms.get(full.waitingRoomCode);
              if (wr) {
                wr.isQueuing = false;
                syncRoomBucketIndex(wr);
              }
            }
            for (const mem of full.membersFull) {
              if (mem.client) dequeueClient(mem.client);
              rc.roster.push({
                uid: mem.uid,
                team: 2,
                slot: slotCounter2++ as MatchSlot,
                bountyElo: mem.bountyElo,
                fighterId: mem.fighterId,
                squadIds: mem.squadIds,
                skinId: mem.skinId,
                originWaitingRoomCode: full.waitingRoomCode,
                queuedAtMs: full.queuedAtMs,
              });
            }
          }

          if (rc.roster.length === 10) {
            mobaMetrics.readyChecks++;
            pendingReadyChecks.set(checkId, rc);
            for (const rm of rc.roster) {
              readyCheckByUid.set(rm.uid, rc);
            }
            emitReadyCheckState(rc, 'PENDING', undefined, nowMs);
          }
        }
        // Ranked 5v5 bot fill (disable with RANKED_3V3_BOT_FILL=0): after waiting RANKED_3V3_FILL_WAIT_MS the
        // oldest waiting solo player + queued solos within +-1 rank tier start a match; free seats are filled
        // with [BOT]s whose skill is the players' tier +-1. Bot matches never award ranked RP (see settlement).
        if (!DEMO_3V3_BOTS && RANKED_3V3_BOT_FILL && batch.matches.length < 32 && !batch.cursor && !mobaMetrics.reducedRate) {
          const waiting: ConnectedClient[] = [];
          const seenUids = new Set<string>();
          for (const c of ranked3Set) {
            if (!c.uid || c.roomCode || c.ws.readyState !== WebSocket.OPEN ||
                readyCheckByUid.has(c.uid) || seenUids.has(c.uid)) continue;
            seenUids.add(c.uid);
            waiting.push(c);
          }
          let oldest: ConnectedClient | null = null;
          for (const c of waiting) if (!oldest || c.queuedAtMs < oldest.queuedAtMs) oldest = c;
          if (oldest && nowMs - oldest.queuedAtMs >= RANKED_3V3_FILL_WAIT_MS) {
            const fillUsers = liveOpsStore.getSnapshot().users;
            const levelOf = (c: ConnectedClient) =>
              botLevelForRankedRp(fillUsers[c.uid ?? '']?.rankedRp?.RANKED_3V3 ?? 0);
            const baseLevel = levelOf(oldest);
            const group = [oldest,...waiting.filter(c=>c!==oldest && Math.abs(levelOf(c)-baseLevel)<=3)]
              .slice(0,10).sort((a,b)=>levelOf(b)-levelOf(a));
            const avgLevel = Math.round(group.reduce((sum,c)=>sum+levelOf(c),0)/group.length);
            const fillRng = createRng(hashSeed(`${oldest.uid}:${oldest.queuedAtMs}`));
            const humansByTeam: Record<1 | 2, ConnectedClient[]> = { 1: [], 2: [] };
            group.forEach((c, i) => humansByTeam[i % 2 === 0 ? 1 : 2].push(c));
            const roster: RoomParticipant[] = [];
            for (const team of [1, 2] as const) {
              let humanIdx = 0;
              for (const slotMeta of getModeSlotBlueprint('RANKED_3V3').filter((m) => m.team === team)) {
                const human = humansByTeam[team][humanIdx++];
                if (human) {
                  const part = createHumanParticipant(human, slotMeta.slot, slotMeta.team);
                  if (part) {
                    roster.push(part);
                    continue;
                  }
                }
                const botBounty = botBountyForLevel(
                  pickBotLevelNear(avgLevel, fillRng)
                );
                roster.push(createSeatBot('RANKED_3V3', slotMeta, botBounty, roster));
              }
            }
            if (roster.some((p) => !p.isBot)) startDraftRoom('RANKED_3V3', roster);
          }
        }
        {
          let totalFoundHumans = 0;
          for (const entry of partyEntries) {
            for (const mem of entry.membersFull) {
              if (readyCheckByUid.has(mem.uid) || (!entry.waitingRoomCode && mem.client?.roomCode)) continue;
              totalFoundHumans++;
            }
            if (totalFoundHumans >= 10) break;
          }
          // Emit strict "Found X/10" queue progress without estimatedBotBackfillSec!
          for (const entry of partyEntries) {
            const elapsedSec = Math.max(0, Math.floor((nowMs - entry.queuedAtMs) / 1000));
            for (const mem of entry.membersFull) {
              if (readyCheckByUid.has(mem.uid) || (!entry.waitingRoomCode && mem.client?.roomCode)) continue;
              const sock = mem.client?.ws ?? pickOpenClientForUid(mem.uid)?.ws;
              if (sock) {
                sendPacket(sock, {
                  type: 'queue_status',
                  mode: 'RANKED_3V3',
                  elapsedSec,
                  foundCount: Math.min(10, totalFoundHumans),
                  requiredCount: 10,
                  ...(entry.waitingRoomCode && rooms.get(entry.waitingRoomCode)?.autoFill
                    ? {
                        estimatedBotBackfillSec: Math.max(0, MOBA_ROOM_FILL_SECONDS - elapsedSec),
                      }
                    : {}),
                });
              }
            }
          }
        }
      }
    }

    // 2A. Draft Rooms Tick (4 Hz = 250ms, countdowns staggered across 8 slots = 2s cadence at high load, 4 slots = 1s at normal load!)
    if (isDraftCheckTick && draftRooms.size > 0) {
      const draftCountdownMask = activeCombatRooms.size >= 150 ? 7 : 3;
      const draftCountdownSlot = draftQuarterTick & draftCountdownMask;
      for (const room of draftRooms) {
        if (room.phase !== 'DRAFT') {
          draftRooms.delete(room);
          continue;
        }
        const isStaggeredCountdownSlot = (room.tickOffset & draftCountdownMask) === draftCountdownSlot;
        if (isStaggeredCountdownSlot && !room.participants.some((p) => !p.isBot && (p.client || mayReturnToDraft(room, p, nowMs)))) {
          deleteRoom(room.roomCode);
          continue;
        }
        if (room.draftStage === 'MAP_RPS' || room.draftStage === 'MAP_PICK') {
          if (isStaggeredCountdownSlot) emitDraftState(room, false);
          tickMapDuel(room, nowMs);
          continue;
        }
        if (room.draftStage === 'BAN_PICK') {
          if (isStaggeredCountdownSlot) {
            emitDraftState(room, false);
          }
          if (nowMs >= room.draftEndsAtMs) {
            autoCompleteExpiredMobaDraftTurn(room, nowMs);
          }
          continue;
        }
        if (room.draftStage === 'HERO_PICK') {
          if (isStaggeredCountdownSlot) {
            emitDraftState(room, false);
          }
          let allLocked = true;
          for (let i = 0; i < room.participants.length; i++) {
            if (!room.participants[i].draftLocked) {
              allLocked = false;
              break;
            }
          }
          if (allLocked || nowMs >= room.draftEndsAtMs) {
            transitionDraftToShipPhase(room, nowMs);
          }
          continue;
        }

        // SHIP_DRAFT stage
        if (room.botShipVoteAtMs > 0 && nowMs >= room.botShipVoteAtMs) {
          room.botShipVoteAtMs = 0;
          applyNaturalBotShipVotes(room, nowMs);
          emitDraftState(room, false);
        }

        if (room.botShipAutoLockAtMs > 0 && nowMs >= room.botShipAutoLockAtMs) {
          room.botShipAutoLockAtMs = 0;
          applyNaturalBotShipVotes(room, nowMs);
          let botLockedAny = false;
          if (!room.team1ShipLocked && !hasHumanOnTeam(room, 1)) {
            room.team1ShipLocked = true;
            botLockedAny = true;
          }
          if (
            hasParticipantsOnTeam(room, 2) &&
            !room.team2ShipLocked &&
            !hasHumanOnTeam(room, 2)
          ) {
            room.team2ShipLocked = true;
            botLockedAny = true;
          }
          if (botLockedAny) {
            emitDraftState(room, false);
            if (shouldInstantLaunchFromShipDraft(room)) {
              launchRoomMatch(room);
              continue;
            }
          }
        }

        if (isStaggeredCountdownSlot) {
          emitDraftState(room, false);
        }

        if (shouldInstantLaunchFromShipDraft(room)) {
          launchRoomMatch(room);
          continue;
        }

        if (nowMs >= room.shipDraftEndsAtMs) {
          finalizeShipDraftOnTimeout(room, nowMs);
          emitDraftState(room, false);
          launchRoomMatch(room);
          continue;
        }
      }
    }

    // 2B. Active Combat Rooms Tick (dedicated Set — NEVER touches idle, waiting, or draft rooms!)
    const ragequitMs = RANKED_FAIR_PLAY_CAPS.ragequitForfeitSeconds * 1000;
    for (const room of activeCombatRooms) {
      if (room.phase !== 'ACTIVE') {
        activeCombatRooms.delete(room);
        continue;
      }
      room.serverTick++;
      const parts = room.participants;
      const pLen = parts.length;

      // Anti-Ragequit check: RANKED_3V3 hands DC players to bot autopilot inside mobaSim;
      // Team modes keep running if teammates remain connected (forfeit team only if ALL humans on a side disconnect).
      if (isOneSecTick && !room.mobaSim) {
        const isTeamRoom =
          room.mode === 'RANKED_1V1_TEAM_RELAY' ||
          room.mode === 'TREASURE_RUSH_2V2' ||
          room.mode === 'COOP_BOSS_RAID';
        if (isTeamRoom) {
          if (room.relayState) {
            let relayTakeoverDirty = false;
            for (let i = 0; i < pLen; i++) {
              const p = parts[i];
              if (!p.isBot && p.disconnectedAtMs && nowMs - p.disconnectedAtMs >= 10_000) {
                const rm = room.relayState.members.find((m) => m.uid === p.uid);
                if (rm && !rm.isBot) {
                  rm.isBot = true;
                  relayTakeoverDirty = true;
                }
              }
            }
            if (relayTakeoverDirty) {
              broadcastRelayState(room, nowMs);
            }
          }
          for (const team of [1, 2] as const) {
            const humansOnTeam = parts.filter((p) => p.team === team && !p.isBot);
            if (humansOnTeam.length === 0) continue;
            const enemyHasConnectedHuman = parts.some(
              (p) => p.team !== team && !p.isBot && !p.disconnectedAtMs
            );
            const allTeamHumansTimedOut = humansOnTeam.every(
              (p) => p.disconnectedAtMs !== null && nowMs - p.disconnectedAtMs >= ragequitMs
            );
            if (allTeamHumansTimedOut && enemyHasConnectedHuman) {
              const otherTeam: 1 | 2 = team === 1 ? 2 : 1;
              void concludeRoomMatch(room, otherTeam);
              break;
            }
          }
        } else {
          for (let i = 0; i < pLen; i++) {
            const p = parts[i];
            if (!p.isBot && p.disconnectedAtMs && nowMs - p.disconnectedAtMs >= ragequitMs) {
              const otherTeam: 1 | 2 = p.team === 1 ? 2 : 1;
              void concludeRoomMatch(room, otherTeam);
              break;
            }
          }
        }
        if (room.phase !== 'ACTIVE') continue;
      }

      // C) RANKED_3V3 MOBA rooms run in the dedicated 30 Hz loop (onMobaTick); never double-simulate here.
      if (room.mobaSim) {
        if (!mobaRooms.has(room) && room.mobaSim.winningTeam === null) {
          mobaRooms.add(room);
          ensureMobaLoop();
        }
        continue;
      }

      // Resolve stored damage even if both players stop attacking.
      for(const player of room.participants){
        if(player.ultimateReadyByFighter){
          const readyAt=player.ultimateReadyByFighter.get(player.fighterId) ?? 0;
          player.actor.ultimateCooldownSec=Math.max(0,(readyAt-nowMs)/1000);
        }
        if(player.step)tickDuel(room,player,nowMs,dt);
        if(room.phase!=='ACTIVE')break;
        if(!player.passive)continue;
        const {actor,passive}=player;
        if(actor.hp<=0)passive.drops=undefined;
        if(passive.drops){
          const reward=advanceDrops(passive,actor,actor.maxHp,dt);
          if(reward){
            actor.hp=Math.min(actor.maxHp,actor.hp+reward.heal);

          }
          room.snapshotDirty=true;
        }
        const due=settlePassive(passive,nowMs);
        if(actor.hp>0 && due?.damage){
          actor.hp=Math.max(0,actor.hp-due.damage);
          const source=room.participants.find(other=>other.uid===due.source);
          if(source)source.actor.damageDealt+=due.damage;
          room.snapshotDirty=true;
          if(room.relayState && actor.hp<=0){
            handleRelayMemberKo(room,player,player.team===1?2:1,nowMs);
            continue;
          }
        }
        actor.passive=passiveView(player.fighterId,passive,nowMs);
        if(room.relayState){
          const slot=getActiveRelaySlot(room.relayState,player.team);
          const member=room.relayState.members.find(m=>m.team===player.team && m.slot===slot);
          if(member?.uid===player.uid)member.hp=actor.hp;
        }
      }
      if(room.phase!=='ACTIVE')continue;
      // Resolve any deferred lethal Ultimate hits once the defender's Future Sight QTE window expires without dodging
      if (room.activeUltimates) {
        for (let atkTeam: 1 | 2 = 1; atkTeam <= 2; atkTeam = (atkTeam + 1) as 1 | 2) {
          const au = room.activeUltimates[atkTeam];
          if (au && au.pendingLethal && !au.dodged && nowMs - au.castAtMs >= 3_400) {
            au.pendingLethal = false;
            const enemy = findActiveEnemyParticipant(room, atkTeam);
            if (enemy && !enemy.isBot) {
              enemy.actor.hp = 0;
              room.snapshotDirty = true;
              if (room.relayState) {
                handleRelayMemberKo(room, enemy, atkTeam, nowMs);
                if (room.phase !== 'ACTIVE') break;
              } else {
                const winner = resolveAuthoritativeWinner(room, nowMs);
                if (winner !== null) {
                  void concludeRoomMatch(room, winner);
                  break;
                }
              }
            }
          }
        }
        if (room.phase !== 'ACTIVE') continue;
      }

      // Authoritative 1v1 / Team Relay Duel tick (cooldowns, pending tag expiry, bot auto-accept, bot low-HP swap, bot-vs-bot combat)
      if (room.relayState && room.mode === 'RANKED_1V1_TEAM_RELAY') {
        const relay = room.relayState;
        let relayDirty = false;

        for (const team of [1, 2] as const) {
          const nextCd = Math.max(
            0,
            Math.ceil(((room.relaySwapCooldownUntilMs?.[team] ?? 0) - nowMs) / 1000)
          );
          if (nextCd !== relay.swapCooldownSecByTeam[team]) {
            relay.swapCooldownSecByTeam[team] = nextCd;
            relayDirty = true;
          }

          relay.pendingTagRequestsByTeam ??= { 1: [], 2: [] };
          const reqList = relay.pendingTagRequestsByTeam[team];
          const prevLen = reqList.length;
          for (let ri = reqList.length - 1; ri >= 0; ri--) {
            if (nowMs >= reqList[ri].expiresAtMs) {
              reqList.splice(ri, 1);
            }
          }
          if (reqList.length !== prevLen) {
            relay.pendingTagByTeam[team] = reqList[0] ?? null;
            if (reqList.length === 0 && room.relayBotAcceptAtMs) {
              room.relayBotAcceptAtMs[team] = 0;
            }
            relayDirty = true;
          }
          const pendingReq = reqList[0] ?? relay.pendingTagByTeam[team];
          if (pendingReq) {
            if (nowMs >= pendingReq.expiresAtMs) {
              relay.pendingTagByTeam[team] = null;
              relay.pendingTagRequestsByTeam[team] = [];
              if (room.relayBotAcceptAtMs) room.relayBotAcceptAtMs[team] = 0;
              relayDirty = true;
            } else {
              const botAcceptAt = room.relayBotAcceptAtMs?.[team] ?? 0;
              if (botAcceptAt > 0 && nowMs >= botAcceptAt) {
                room.relayBotAcceptAtMs![team] = 0;
                const activeSlot = getActiveRelaySlot(relay, team);
                const activeMember = relay.members.find(
                  (m) => m.team === team && m.slot === activeSlot
                );
                const reqMember = relay.members.find(
                  (m) => m.team === team && m.slot === pendingReq.requesterSlot
                );
                if (activeMember?.isBot && reqMember?.alive) {
                  performRelaySwap(room, team, reqMember.slot, 'tag_v', nowMs);
                  relayDirty = false;
                } else {
                  relay.pendingTagRequestsByTeam[team] = reqList.filter(
                    (r) => r.requesterUid !== pendingReq.requesterUid
                  );
                  relay.pendingTagByTeam[team] = relay.pendingTagRequestsByTeam[team][0] ?? null;
                  relayDirty = true;
                }
              }
            }
          }

          // Active Bot low-HP (<45%) smart swap to healthier alive teammate
          if (isOneSecTick && (room.relaySwapCooldownUntilMs?.[team] ?? 0) <= nowMs && !relay.pendingTagByTeam[team]) {
            const activeSlot = getActiveRelaySlot(relay, team);
            const activeMember = relay.members.find(
              (m) => m.team === team && m.slot === activeSlot
            );
            if (
              activeMember &&
              activeMember.alive &&
              activeMember.isBot &&
              activeMember.hp / Math.max(1, activeMember.maxHp) < 0.45
            ) {
              const benchHealthiest = relay.members
                .filter((m) => m.team === team && m.slot !== activeSlot && m.alive)
                .sort(
                  (a, b) =>
                    Number(a.isBot) - Number(b.isBot) ||
                    b.hp / Math.max(1, b.maxHp) - a.hp / Math.max(1, a.maxHp)
                )[0];
              if (benchHealthiest && benchHealthiest.hp > activeMember.hp + 150) {
                performRelaySwap(room, team, benchHealthiest.slot, 'tag_v', nowMs);
                relayDirty = false;
              }
            }
          }
        }

        // Authoritative Bot-vs-Bot combat when both currently active fighters on Team 1 and Team 2 are Bots
        const t1ActiveSlot = relay.team1ActiveSlot;
        const t2ActiveSlot = relay.team2ActiveSlot;
        const t1ActivePart = parts.find((pt) => pt.team === 1 && pt.slot === t1ActiveSlot);
        const t2ActivePart = parts.find((pt) => pt.team === 2 && pt.slot === t2ActiveSlot);
        if (
          t1ActivePart &&
          t2ActivePart &&
          t1ActivePart.isBot &&
          t2ActivePart.isBot &&
          t1ActivePart.actor.hp > 0 &&
          t2ActivePart.actor.hp > 0
        ) {
          const nextSimAt = room.relayNextBotSimAtMs ?? 0;
          if (nowMs >= nextSimAt) {
            room.relayNextBotSimAtMs = nowMs + 650;
            const dmg1 = 105 + nextFastRandomInt(0, 75);
            const dmg2 = 105 + nextFastRandomInt(0, 75);
            t1ActivePart.actor.damageDealt += dmg1;
            t2ActivePart.actor.damageDealt += dmg2;
            t2ActivePart.actor.hp = Math.max(0, t2ActivePart.actor.hp - dmg1);
            t1ActivePart.actor.hp = Math.max(0, t1ActivePart.actor.hp - dmg2);
            t1ActivePart.actor.rage = Math.min(300, t1ActivePart.actor.rage + 18);
            t2ActivePart.actor.rage = Math.min(300, t2ActivePart.actor.rage + 18);
            const m1 = relay.members.find((m) => m.uid === t1ActivePart.uid);
            const m2 = relay.members.find((m) => m.uid === t2ActivePart.uid);
            if (m1) {
              m1.hp = t1ActivePart.actor.hp;
              m1.rage = t1ActivePart.actor.rage;
            }
            if (m2) {
              m2.hp = t2ActivePart.actor.hp;
              m2.rage = t2ActivePart.actor.rage;
            }
            room.snapshotDirty = true;
            relayDirty = true;
            if (t2ActivePart.actor.hp <= 0) {
              handleRelayMemberKo(room, t2ActivePart, 1, nowMs);
              relayDirty = false;
            } else if (t1ActivePart.actor.hp <= 0) {
              handleRelayMemberKo(room, t1ActivePart, 2, nowMs);
              relayDirty = false;
            }
          }
        }

        if (room.phase !== 'ACTIVE') continue;
        if (relayDirty) {
          broadcastRelayState(room, nowMs);
        }
      }

      // Mode-specific authoritative mechanics:
      // A) 3P Co-op Yonko Boss Raid
      if (room.bossRaid) {
        const raid = room.bossRaid;
        const hpRatio = raid.hp / raid.maxHp;
        if (hpRatio <= 0.3 && raid.phase < 3) {
          raid.phase = 3;
          raid.actionLabel = 'Pha 3 CUỒNG NỘ: Hỏa Long Đại Cự · Mưa Thiên Thạch AoE!';
          room.snapshotDirty = true;
        } else if (hpRatio <= 0.65 && raid.phase < 2) {
          raid.phase = 2;
          raid.actionLabel = 'Pha 2: Hóa Thanh Long Khổng Lồ · Càn Quét Bolo Breath!';
          room.snapshotDirty = true;
        }

        for (let i = 0; i < pLen; i++) {
          const p = parts[i];
          if (p.isBot && raid.hp > 0) {
            const botDps = (85 + raid.phase * 25) * dt;
            raid.hp = Math.max(0, raid.hp - botDps);
            for (let dIdx = 0; dIdx < raid.dpsBoard.length; dIdx++) {
              if (raid.dpsBoard[dIdx].uid === p.uid) {
                raid.dpsBoard[dIdx].damage = Math.round(raid.dpsBoard[dIdx].damage + botDps);
                break;
              }
            }
          }
        }

        if (room.nextBossTelegraphAtMs && nowMs >= room.nextBossTelegraphAtMs) {
          const targetP = parts[nextFastRandomInt(0, pLen)];
          const count = raid.phase === 3 ? 2 : 1;
          for (let i = 0; i < count; i++) {
            raid.telegraphs.push({
              id: `aoe_${room.serverTick}_${i}`,
              x: (targetP?.actor.x ?? 0) + (i === 0 ? 0 : (nextFastRandomInt(0, 2) === 0 ? -6 : 6)),
              z: (targetP?.actor.z ?? 0) + nextFastRandomInt(-3, 4),
              radius: raid.phase === 3 ? 6.2 : 4.8,
              remainingSec: 2.4,
              maxSec: 2.4,
              label: raid.phase === 3 ? 'HỎA LONG XUNG KÍCH!' : 'LÔI MINH ĐỊA CHẤN!',
            });
          }
          room.nextBossTelegraphAtMs = nowMs + (raid.phase === 3 ? 3_800 : 5_200);
          room.snapshotDirty = true;
        }

        for (let i = raid.telegraphs.length - 1; i >= 0; i--) {
          raid.telegraphs[i].remainingSec -= dt;
          if (raid.telegraphs[i].remainingSec <= 0) {
            raid.telegraphs.splice(i, 1);
          }
        }

        if (raid.hp <= 0) {
          void concludeRoomMatch(room, 1);
          continue;
        }
      }

      // Unlimited match time across all online modes (1v1, 2v2, 3v3):
      // matches never conclude by clock timeout (only HP KO, Nexus destruction, 3/3 domination, or disconnect).

      // B) 2v2 Treasure Chest Rush (3 Zones, unlimited elapsed timer, 3.5s capture, 25s 3/3 domination)
      if (room.treasureRush) {
        const tr = room.treasureRush;
        tr.timeRemainingSec += dt;
        const zonePhase = Math.floor(nowMs / 7000);
        const zones = tr.zones;
        const zLen = zones.length;

        for (let i = 0; i < pLen; i++) {
          const p = parts[i];
          if (!p.isBot) continue;
          const targetZone = zones[(p.slot + zonePhase) % zLen];
          const dx = targetZone.x - p.actor.x;
          const dz = targetZone.z - p.actor.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 1.8) {
            p.actor.x = round2(p.actor.x + (dx / dist) * 7.5 * dt);
            p.actor.z = round2(p.actor.z + (dz / dist) * 7.5 * dt);
          }
        }

        let t1Owned = 0;
        let t2Owned = 0;
        const captureRate = dt / RANKED_FAIR_PLAY_CAPS.treasureCaptureHoldSeconds;
        for (let zi = 0; zi < zLen; zi++) {
          const z = zones[zi];
          let t1In = 0;
          let t2In = 0;
          const rSq = z.radius * z.radius;
          for (let i = 0; i < pLen; i++) {
            const p = parts[i];
            if (p.actor.hp <= 0) continue;
            const dx = p.actor.x - z.x;
            const dz = p.actor.z - z.z;
            if (dx * dx + dz * dz <= rSq) {
              if (p.team === 1) t1In++;
              else t2In++;
            }
          }

          if (t1In > 0 && t2In === 0 && z.ownerTeam !== 1) {
            z.capturingTeam = 1;
            z.captureProgress = Math.min(1, z.captureProgress + captureRate);
            if (z.captureProgress >= 1) {
              z.ownerTeam = 1;
              z.captureProgress = 0;
              z.capturingTeam = 0;
              room.snapshotDirty = true;
            }
          } else if (t2In > 0 && t1In === 0 && z.ownerTeam !== 2) {
            z.capturingTeam = 2;
            z.captureProgress = Math.min(1, z.captureProgress + captureRate);
            if (z.captureProgress >= 1) {
              z.ownerTeam = 2;
              z.captureProgress = 0;
              z.capturingTeam = 0;
              room.snapshotDirty = true;
            }
          } else if (t1In === 0 && t2In === 0 && z.captureProgress > 0) {
            z.captureProgress = Math.max(0, z.captureProgress - dt * 0.35);
            if (z.captureProgress === 0) z.capturingTeam = 0;
          }

          if (z.ownerTeam === 1) {
            t1Owned++;
            tr.team1Points += dt * 4.5;
          } else if (z.ownerTeam === 2) {
            t2Owned++;
            tr.team2Points += dt * 4.5;
          }
        }

        if (t1Owned === 3) {
          tr.dominationTeam = 1;
          tr.dominationTimerSec += dt;
        } else if (t2Owned === 3) {
          tr.dominationTeam = 2;
          tr.dominationTimerSec += dt;
        } else {
          tr.dominationTeam = 0;
          tr.dominationTimerSec = 0;
        }

        if (tr.dominationTimerSec >= RANKED_FAIR_PLAY_CAPS.treasureTripleDominationWinSeconds) {
          void concludeRoomMatch(room, tr.dominationTeam === 2 ? 2 : 1);
          continue;
        }
      }

      if (isOneSecTick && !room.mobaSim) {
        const autoWinner = resolveAuthoritativeWinner(room, nowMs);
        if (autoWinner !== null) {
          void concludeRoomMatch(room, autoWinner);
          continue;
        }
      }

      // Adaptive staggered authoritative room_snapshot reconciliation:
      // - Direct combat_sync already relays live player transforms & 0ms attacks/ults in < 10ms
      // - Staggered by `room.tickOffset` so 300+ active rooms never burst on the same tick!
      const isHighLoad = activeCombatRooms.size >= 150;
      const stride =
        room.bossRaid || room.treasureRush
          ? isHighLoad
            ? OBJECTIVE_SNAPSHOT_TICK_STRIDE_HIGH_LOAD
            : OBJECTIVE_SNAPSHOT_TICK_STRIDE_LOW_LOAD
          : isHighLoad
            ? PVP_SNAPSHOT_TICK_STRIDE_HIGH_LOAD
            : PVP_SNAPSHOT_TICK_STRIDE_LOW_LOAD;
      if (
        room.snapshotDirty ||
        room.serverTick === 1 ||
        (room.serverTick + room.tickOffset) % stride === 0
      ) {
        room.snapshotDirty = false;
        if (room.treasureRush) {
          broadcastToRoom(
            room,
            {
              type: 'room_snapshot',
              roomCode: room.roomCode,
              mode: room.mode,
              serverTick: room.serverTick,
              actors: room.actorRefs,
              treasureRush: {
                timeRemainingSec: round1(room.treasureRush.timeRemainingSec),
                team1Points: Math.round(room.treasureRush.team1Points),
                team2Points: Math.round(room.treasureRush.team2Points),
                dominationTeam: room.treasureRush.dominationTeam,
                dominationTimerSec: round1(room.treasureRush.dominationTimerSec),
                zones: room.treasureRush.zones,
              },
            },
            true
          );
        } else if (room.bossRaid) {
          broadcastToRoom(
            room,
            {
              type: 'room_snapshot',
              roomCode: room.roomCode,
              mode: room.mode,
              serverTick: room.serverTick,
              actors: room.actorRefs,
              bossRaid: room.bossRaid,
            },
            true
          );
        } else if (hasReceptiveRoomClient(room, true)) {
          // Pure PvP snapshot fast path: skip Buffer.byteLength + UTF-8 scan when all participant UIDs are ASCII
          const raw = `{"type":"room_snapshot","roomCode":"${room.roomCode}","mode":"${room.mode}","serverTick":${room.serverTick},"actors":${JSON.stringify(room.actorRefs)}}`;
          broadcastRawToRoom(room, raw, true, undefined, Boolean(room.allUidsAscii));
        }
      }
    }
  }, SIM_TICK_INTERVAL_MS);

  // 30s Heartbeat / Dead-Socket Sweep & 10-minute Abandoned Room Pruner
  const heartbeatInterval = setInterval(() => {
    const nowMs = Date.now();
    let droppedSockets = false;

    for (const c of clients) {
      if (!c.isAlive || (!c.uid && nowMs - c.connectedAtMs > UNAUTH_SOCKET_TIMEOUT_MS)) {
        const deadUid = c.uid;
        const deadRoom = c.roomCode ? rooms.get(c.roomCode) : undefined;
        dequeueClient(c);
        if (deadRoom?.phase !== 'DRAFT') removeClientFromWaitingRoom(c);
        unbindClientUid(c);
        clients.delete(c);
        const remainingDeadOpen = deadUid ? pickOpenClientForUid(deadUid) : null;
        if (deadUid && !remainingDeadOpen) {
          cleanupUserVoiceState(deadUid, deadRoom ?? null);
          if (deadRoom && (deadRoom.phase === 'ACTIVE' || deadRoom.phase === 'DRAFT')) {
            const deadPart = getParticipantByUid(deadRoom, deadUid);
            if (deadPart && deadPart.client === c) {
              deadPart.client = null;
              deadPart.disconnectedAtMs = nowMs;
              deadRoom.mobaSim?.setHeroConnected(deadUid, false, nowMs);
            }
          }
        }
        droppedSockets = true;
        try {
          c.ws.terminate();
        } catch {
          // Ignore already closed socket
        }
        continue;
      }
      c.isAlive = false;
      if (c.ws.readyState === WebSocket.OPEN && c.ws.bufferedAmount < CRITICAL_MAX_BUFFERED) {
        try {
          c.ws.ping();
        } catch {
          // Ignore transient ping error
        }
      }
    }

    for (const room of rooms.values()) {
      const ageMs = nowMs - room.createdAtMs;
      const idleMs = nowMs - room.lastActivityAtMs;
      const allHumansGone = room.participants.every((p) => p.isBot || !p.client);

      if (
        room.phase === 'FINISHED' ||
        (room.phase === 'WAITING_PRIVATE' && (idleMs > STALE_ROOM_TTL_MS || allHumansGone)) ||
        (allHumansGone && idleMs > STALE_ROOM_TTL_MS) ||
        (!room.regionLink && !room.workerResult && ageMs > 30 * 60 * 1000)
      ) {
        for (const p of room.participants) {
          if (p.client && p.client.roomCode === room.roomCode) {
            p.client.roomCode = null;
          }
        }
        deleteRoom(room.roomCode);
      }
    }

    if (droppedSockets) {
      schedulePresenceBroadcast();
    }
  }, HEARTBEAT_INTERVAL_MS);
  heartbeatInterval.unref();

  wss.on('error', (err) => {
    console.error('[RealtimeHub] WebSocketServer error:', err);
  });

  wss.on('close', () => {
    clearInterval(simInterval);
    clearInterval(heartbeatInterval);
    mobaLoop?.stop();
    mobaLoop = null;
    mobaRooms.clear();
    clients.clear();
    clientsByUid.clear();
    rooms.clear();
    activeCombatRooms.clear();
    draftRooms.clear();
    queuingWaitingRooms.clear();
    roomByUserUid.clear();
    voiceStateByUid.clear();
    if (presenceTimer) {
      clearTimeout(presenceTimer);
      presenceTimer = null;
    }
  });

  const broadcastMobaCombatSyncRaw = (
    room: ActiveRoom,
    sender: RoomParticipant,
    raw: string,
    volatile: boolean,
    isPureAscii: boolean,
    nowMs: number
  ) => {
    broadcastRawToTeam(room, sender.team, raw, volatile, sender.uid, isPureAscii);
    const enemyTeam: 1 | 2 = sender.team === 1 ? 2 : 1;
    if (room.mobaSim && room.mobaSim.isHeroVisibleToTeam(sender.uid, enemyTeam, nowMs)) {
      broadcastRawToTeam(room, enemyTeam, raw, volatile, sender.uid, isPureAscii);
    }
  };

  // Zero-allocation movement relay shared by both the direct Buffer fast path and parsed JSON fallback
  function relayPureMovementUpdate(
    room: ActiveRoom,
    p: RoomParticipant,
    rawX: number,
    rawY: number,
    rawZ: number,
    rawYaw: number,
    rawState: string,
    rawForm: number,
    rawEnergy: number,
    rawRage: number,
    nowMs: number
  ): void {
    room.lastActivityAtMs = nowMs;
    const actor = p.actor;
    const prevState = actor.state;
    const prevFormIndex = actor.formIndex;

    if (!p.isBot) {
      const ac = (p.antiCheat ??= createActorAntiCheatState(actor.x, actor.y, actor.z));
      const rateVerdict = checkCombatInputRateLimit(ac, {
        uid: p.uid,
        roomCode: room.roomCode,
        mode: room.mode,
        nowMs,
      });
      if (rateVerdict.flagged) {
        room.rankedInvalidated = true;
      }
      if (!rateVerdict.allowed) {
        return;
      }
    }

    if (room.mobaSim) {
      const validated = room.mobaSim.validateHeroMove(
        p.uid,
        rawX,
        rawY,
        rawZ,
        rawYaw,
        rawState,
        rawForm,
        nowMs
      );
      if (validated) {
        actor.x = validated.x;
        actor.y = validated.y;
        actor.z = validated.z;
        actor.facingYaw = round2(validated.facingYaw);
        actor.state = validated.state;
        actor.formIndex = validated.formIndex;
      } else {
        actor.x = round2(rawX < -118 ? -118 : rawX > 118 ? 118 : rawX);
        actor.y = round2(rawY < -5 ? -5 : rawY > 30 ? 30 : rawY);
        actor.z = round2(rawZ < -118 ? -118 : rawZ > 118 ? 118 : rawZ);
        actor.facingYaw = round2(rawYaw);
        actor.state = rawState;
        actor.formIndex = rawForm < 0 ? 0 : rawForm > 5 ? 5 : rawForm;
      }
    } else if (!p.isBot) {
      const ac = (p.antiCheat ??= createActorAntiCheatState(actor.x, actor.y, actor.z));
      const clampedForm = rawForm < 0 ? 0 : rawForm > 5 ? 5 : rawForm;
      const pvpArenaBound =
        room.mode === 'TREASURE_RUSH_2V2' || room.mode === 'COOP_BOSS_RAID' ? 95 : 65;
      const moveVerdict = validatePvpMove({
        state: ac,
        fighterId: p.fighterId,
        formIndex: clampedForm,
        rawX,
        rawY,
        rawZ,
        combatState: rawState,
        arenaBound: pvpArenaBound,
        uid: p.uid,
        roomCode: room.roomCode,
        mode: room.mode,
        nowMs,
      });
      if (moveVerdict.flagged) {
        room.rankedInvalidated = true;
      }
      actor.x = round2(moveVerdict.x);
      actor.y = round2(moveVerdict.y);
      actor.z = round2(moveVerdict.z);
      actor.facingYaw = round2(rawYaw);
      actor.state = rawState;
      actor.formIndex = clampedForm;
    } else {
      actor.x = round2(rawX < -45 ? -45 : rawX > 45 ? 45 : rawX);
      actor.y = round2(rawY < -5 ? -5 : rawY > 30 ? 30 : rawY);
      actor.z = round2(rawZ < -45 ? -45 : rawZ > 45 ? 45 : rawZ);
      actor.facingYaw = round2(rawYaw);
      actor.state = rawState;
      actor.formIndex = rawForm < 0 ? 0 : rawForm > 5 ? 5 : rawForm;
    }
    actor.skillEnergy = round1(rawEnergy < 0 ? 0 : rawEnergy > 100 ? 100 : rawEnergy);
    actor.rage = round1(rawRage < 0 ? 0 : rawRage > 300 ? 300 : rawRage);
    room.mobaSim?.noteHeroRage(p.uid, actor.rage, nowMs);

    const isDiscreteInstant =
      actor.formIndex !== prevFormIndex ||
      (actor.state !== prevState && isDiscreteCombatState(actor.state));
    const activeCount = activeCombatRooms.size;
    const movementRelayIntervalMs =
      activeCount >= 220
        ? COMBAT_RELAY_MIN_INTERVAL_HIGH_LOAD_MS
        : activeCount >= 120
          ? COMBAT_RELAY_MIN_INTERVAL_MID_LOAD_MS
          : COMBAT_RELAY_MIN_INTERVAL_LOW_LOAD_MS;
    if (!isDiscreteInstant && nowMs - p.lastCombatRelayAtMs < movementRelayIntervalMs) {
      return;
    }

    const parts = room.participants;
    if (!room.mobaSim && parts.length === 2) {
      const other = parts[0] === p ? parts[1] : parts[0];
      if (other.isBot) return;
      const resolvedOtherClient =
        other.client && other.client.ws.readyState === WebSocket.OPEN
          ? other.client
          : pickOpenClientForUid(other.uid);
      if (resolvedOtherClient) {
        other.client = resolvedOtherClient;
      }
      const targetWs = resolvedOtherClient?.ws;
      if (targetWs) {
        if (isSocketReceptiveFast(targetWs, VOLATILE_MAX_BUFFERED)) {
          p.lastCombatRelayAtMs = nowMs;
          const knownStateJson = COMMON_COMBAT_STATE_JSON.get(actor.state);
          const stateJson = knownStateJson ?? JSON.stringify(actor.state);
          const isAscii = p.uidIsAscii && knownStateJson !== undefined;
          const prefix =
            p.combatSyncPrefix ||
            `{"type":"combat_sync","roomCode":"${room.roomCode}","senderUid":${p.uidJson},"senderSlot":${p.slot},"senderTeam":${p.team},"x":`;
          const encoded = `${prefix}${actor.x},"y":${actor.y},"z":${actor.z},"facingYaw":${actor.facingYaw},"state":${stateJson},"formIndex":${actor.formIndex},"hp":${actor.hp},"rage":${actor.rage},"skillEnergy":${actor.skillEnergy}}`;
          writePreFramedToSocket(
            targetWs,
            encodeWsTextFrame(encoded, isAscii),
            encoded,
            VOLATILE_MAX_BUFFERED
          );
        }
        return;
      }
    }
    if (!hasReceptiveRoomClient(room, true, p.uid)) return;
    p.lastCombatRelayAtMs = nowMs;
    const knownStateJson = COMMON_COMBAT_STATE_JSON.get(actor.state);
    const stateJson = knownStateJson ?? JSON.stringify(actor.state);
    const isAscii = p.uidIsAscii && knownStateJson !== undefined;
    const prefix =
      p.combatSyncPrefix ||
      `{"type":"combat_sync","roomCode":"${room.roomCode}","senderUid":${p.uidJson},"senderSlot":${p.slot},"senderTeam":${p.team},"x":`;
    const encoded = `${prefix}${actor.x},"y":${actor.y},"z":${actor.z},"facingYaw":${actor.facingYaw},"state":${stateJson},"formIndex":${actor.formIndex},"hp":${actor.hp},"rage":${actor.rage},"skillEnergy":${actor.skillEnergy}}`;
    if (room.mobaSim) {
      broadcastMobaCombatSyncRaw(room, p, encoded, true, isAscii, nowMs);
    } else {
      broadcastRawToRoom(room, encoded, true, p.uid, isAscii);
    }
  }

  // Dedicated zero-allocation movement fast-path + special combat event split for V8 TurboFan inlining
  function handleCombatInputPacket(
    client: ConnectedClient,
    msg: Extract<ClientWsPacket, { type: 'combat_input' }>,
    nowMs: number
  ): void {
    let room = client.activeRoom;
    let p = client.activeParticipant;
    if (!room || room.phase !== 'ACTIVE' || !p) {
      if (!client.uid || !client.roomCode) return;
      room = rooms.get(client.roomCode) ?? null;
      if (!room || room.phase !== 'ACTIVE') return;
      p = getParticipantByUid(room, client.uid) ?? null;
      if (!p) return;
      client.activeRoom = room;
      client.activeParticipant = p;
    }

    if (room.relayState && room.mode === 'RANKED_1V1_TEAM_RELAY') {
      const activeSlot = getActiveRelaySlot(room.relayState, p.team);
      if (p.slot !== activeSlot) {
        // Ignore combat inputs & attacks from benched non-active teammates
        return;
      }
    }

    const rawState = typeof msg.state === 'string' && msg.state.length > 0 ? msg.state : 'idle';
    const clampedState = rawState.length > 24 ? rawState.slice(0, 24) : rawState;

    // Pure movement fast path (~95% of all 1,000-CCU packets): bypasses attack/ultimate branches completely!
    if (
      msg.attackEvent === undefined &&
      msg.ultimateCast === undefined &&
      msg.ultimateDodged === undefined
    ) {
      relayPureMovementUpdate(
        room,
        p,
        Number(msg.x) || 0,
        Number(msg.y) || 0,
        Number(msg.z) || 0,
        Number(msg.facingYaw) || 0,
        clampedState,
        Math.trunc(Number(msg.formIndex) || 0),
        Number(msg.skillEnergy) || 0,
        Number(msg.rage) || 0,
        nowMs
      );
      if (room.relayState) {
        const activeSlot = getActiveRelaySlot(room.relayState, p.team);
        const activeMem = room.relayState.members.find(
          (m) => m.team === p.team && m.slot === activeSlot
        );
        if (activeMem) {
          activeMem.rage = p.actor.rage;
        }
      }
      return;
    }

    room.lastActivityAtMs = nowMs;
    const actor = p.actor;
    const prevState = actor.state;
    const prevFormIndex = actor.formIndex;

    const rawX = Number(msg.x) || 0;
    const rawY = Number(msg.y) || 0;
    const rawZ = Number(msg.z) || 0;
    const rawYaw = Number(msg.facingYaw) || 0;
    const rawForm = Math.trunc(Number(msg.formIndex) || 0);

    if (!p.isBot) {
      const ac = (p.antiCheat ??= createActorAntiCheatState(actor.x, actor.y, actor.z));
      const rateVerdict = checkCombatInputRateLimit(ac, {
        uid: p.uid,
        roomCode: room.roomCode,
        mode: room.mode,
        nowMs,
      });
      if (rateVerdict.flagged) {
        room.rankedInvalidated = true;
      }
      if (!rateVerdict.allowed) {
        return;
      }
    }

    if (room.mobaSim) {
      const validated = room.mobaSim.validateHeroMove(
        p.uid,
        rawX,
        rawY,
        rawZ,
        rawYaw,
        clampedState,
        rawForm,
        nowMs
      );
      if (validated) {
        actor.x = validated.x;
        actor.y = validated.y;
        actor.z = validated.z;
        actor.facingYaw = round2(validated.facingYaw);
        actor.state = validated.state;
        actor.formIndex = validated.formIndex;
      } else {
        actor.x = round2(rawX < -118 ? -118 : rawX > 118 ? 118 : rawX);
        actor.y = round2(rawY < -5 ? -5 : rawY > 30 ? 30 : rawY);
        actor.z = round2(rawZ < -118 ? -118 : rawZ > 118 ? 118 : rawZ);
        actor.facingYaw = round2(rawYaw);
        actor.state = clampedState;
        actor.formIndex = rawForm < 0 ? 0 : rawForm > 5 ? 5 : rawForm;
      }
    } else if (!p.isBot) {
      const ac = (p.antiCheat ??= createActorAntiCheatState(actor.x, actor.y, actor.z));
      const clampedForm = rawForm < 0 ? 0 : rawForm > 5 ? 5 : rawForm;
      const pvpArenaBound =
        room.mode === 'TREASURE_RUSH_2V2' || room.mode === 'COOP_BOSS_RAID' ? 95 : 65;
      const moveVerdict = validatePvpMove({
        state: ac,
        fighterId: p.fighterId,
        formIndex: clampedForm,
        rawX,
        rawY,
        rawZ,
        combatState: clampedState,
        arenaBound: pvpArenaBound,
        uid: p.uid,
        roomCode: room.roomCode,
        mode: room.mode,
        nowMs,
      });
      if (moveVerdict.flagged) {
        room.rankedInvalidated = true;
      }
      actor.x = round2(moveVerdict.x);
      actor.y = round2(moveVerdict.y);
      actor.z = round2(moveVerdict.z);
      actor.facingYaw = round2(rawYaw);
      actor.state = clampedState;
      actor.formIndex = clampedForm;
    } else {
      actor.x = round2(rawX < -45 ? -45 : rawX > 45 ? 45 : rawX);
      actor.y = round2(rawY < -5 ? -5 : rawY > 30 ? 30 : rawY);
      actor.z = round2(rawZ < -45 ? -45 : rawZ > 45 ? 45 : rawZ);
      actor.facingYaw = round2(rawYaw);
      actor.state = clampedState;
      actor.formIndex = rawForm < 0 ? 0 : rawForm > 5 ? 5 : rawForm;
    }
    const rawEnergy = Number(msg.skillEnergy) || 0;
    actor.skillEnergy = round1(rawEnergy < 0 ? 0 : rawEnergy > 100 ? 100 : rawEnergy);
    const rawRage = Number(msg.rage) || 0;
    actor.rage = round1(rawRage < 0 ? 0 : rawRage > 300 ? 300 : rawRage);
    if (room.relayState) {
      const activeSlot = getActiveRelaySlot(room.relayState, p.team);
      const activeMem = room.relayState.members.find(
        (m) => m.team === p.team && m.slot === activeSlot
      );
      if (activeMem) {
        activeMem.rage = actor.rage;
      }
    }

    handleCombatSpecialEvent(room, p, msg, prevState, prevFormIndex, nowMs);
  }

  const duelBounds = (room: ActiveRoom) => room.mode==='TREASURE_RUSH_2V2'||room.mode==='COOP_BOSS_RAID'?95:65;
  const duelBody = ({uid,actor}: RoomParticipant): DuelBody =>
    ({uid,x:actor.x,z:actor.z,yaw:actor.facingYaw,hp:actor.hp,maxHp:actor.maxHp});
  function duelFoe(room: ActiveRoom, p: RoomParticipant): {body?: DuelBody; part?: RoomParticipant} {
    if (room.bossRaid) return {body:{uid:'boss',x:room.bossRaid.x,z:room.bossRaid.z,yaw:0,hp:room.bossRaid.hp,maxHp:room.bossRaid.maxHp}};
    const part = findActiveEnemyParticipant(room,p.team);
    return part ? {body:duelBody(part),part} : {};
  }
  /** The server moves a duellist: the next reports are measured from here. */
  function placeDuellist(p: RoomParticipant, to: AimPoint, nowMs: number): void {
    p.actor.x=round2(to.x);p.actor.y=0;p.actor.z=round2(to.z);
    if(p.antiCheat)Object.assign(p.antiCheat,{lastValidX:p.actor.x,lastValidY:0,lastValidZ:p.actor.z,lastMoveAtMs:nowMs});
  }
  /** Everybody plays a further press from the server's word, its own caster as well. */
  function sendDuelStep(room: ActiveRoom, p: RoomParticipant, cast: UltimateCast | undefined, nowMs: number, extra: Partial<UltimateCastNetPayload>): void {
    const {actor}=p,st=p.step!;
    if(cast)(room.activeUltimates ??= {1:null,2:null})[p.team]={casterUid:p.uid,castAtMs:nowMs,castForm:st.form,snake:st.snake,aim:cast,
      damageApplied:0,dodged:false,pendingLethal:false};
    actor.step=stepView(st,nowMs);
    p.lastCombatRelayAtMs=nowMs;
    room.snapshotDirty=true;
    broadcastToRoom(room,{type:'combat_sync',roomCode:room.roomCode,senderUid:p.uid,senderSlot:p.slot,senderTeam:p.team,
      x:actor.x,y:actor.y,z:actor.z,facingYaw:actor.facingYaw,state:actor.state,formIndex:actor.formIndex,hp:actor.hp,rage:actor.rage,
      skillEnergy:actor.skillEnergy,ultimateCast:{skillName:st.plan.vi,subtitle:'',accent:'#f59e0b',formIndex:st.form,
        subMode:st.snake?'snakeman':'boundman',characterId:p.fighterId,
        ...(cast?{origin:cast.origin,target:cast.target,...(cast.stage?{stage:cast.stage}:{})}:{}),...extra}});
  }
  function pressDuel(room: ActiveRoom, p: RoomParticipant, pointer: AimPoint, nowMs: number, auto=false): boolean {
    const st=p.step,{actor}=p;
    if(!st || actor.hp<=0 || ['ko','hitstun','knockdown','hit'].includes(actor.state))return false;
    if(p.charge){
      const {at,cast}=p.charge,held=nowMs-at,spec=chargedSpec(ultimateSpec(p.fighterId,st.form,st.snake),chargePower(held));
      const dx=pointer.x-actor.x,dz=pointer.z-actor.z,d=Math.hypot(dx,dz)||1;
      const reach=(spec.full?spec.range:Math.min(spec.range,spec.shape==='line'||spec.shape==='cone'?Math.max(d,spec.range*.7):d))/d;
      const to={x:actor.x+dx*reach,z:actor.z+dz*reach},far=Math.hypot(to.x,to.z),most=duelBounds(room);
      if(far>most){to.x*=most/far;to.z*=most/far;}
      p.charge=undefined;
      const shot:UltimateCast={...cast,spec,origin:{x:actor.x,z:actor.z},target:to,share:chargeShare(st.plan,held)};
      sendDuelStep(room,p,shot,nowMs,{power:Math.round(chargePower(held)*100)});
      p.step=undefined;
      actor.step=null;
      return true;
    }
    const run=room.activeUltimates?.[p.team],spec=run?.casterUid===p.uid?run.aim?.spec:undefined;
    let rest=0;
    if(st.plan.kind==='burst' && spec?.channel)
      for(let i=(run!.lastPulse??-1)+1;i<spec.channel.pulses;i++)rest+=pulseDamage(spec,1000,i)/1000;
    const foe=duelFoe(room,p),press=pressDuelStep(st,duelBody(p),foe.body,pointer,nowMs,duelBounds(room),{auto,rest});
    if(!press)return false;
    if(press.guard){
      const passive=p.passive??=createPassive();
      passive.parryUntil=st.guardUntil;
      passive.parriedBy=null;
      actor.passive=passiveView(p.fighterId,passive,nowMs);
    }
    if(press.blink)placeDuellist(p,press.blink,nowMs);
    if(press.swap && foe.part)placeDuellist(foe.part,press.swap,nowMs);
    sendDuelStep(room,p,press.cast,nowMs,{...(press.blink?{blink:press.blink}:{}),...(press.swap && foe.part?{swap:press.swap}:{}),
      ...(press.shove?{shove:press.shove}:{}),...(press.guard?{guard:true}:{})});
    return true;
  }
  function tickDuel(room: ActiveRoom, p: RoomParticipant, nowMs: number, dt: number): void {
    const st=p.step!,{actor}=p,foe=duelFoe(room,p);
    if(actor.hp<=0){
      p.step=p.charge=undefined;
      actor.step=null;
      return;
    }
    if(p.charge){
      // Hurt while holding back: the R is lost, half its cooldown comes back.
      if(['ko','knockdown'].includes(actor.state)){
        const ready=p.ultimateReadyByFighter?.get(p.fighterId);
        if(ready)p.ultimateReadyByFighter!.set(p.fighterId,nowMs+(ready-nowMs)/2);
        p.step=p.charge=undefined;
        if(room.activeUltimates)room.activeUltimates[p.team]=null;
      }else if(nowMs-p.charge.at>=CHARGE.fullMs+500){
        const {target}=p.charge.cast;
        pressDuel(room,p,target,nowMs,true);
      }
      return;
    }
    const by=p.passive?.parriedBy;
    if(by){
      p.passive!.parriedBy=null;
      if(foe.body && st.plan.kind==='guard')sendDuelStep(room,p,counterDuelStep(st,duelBody(p),foe.body,nowMs,duelBounds(room)),nowMs,{});
    }
    const tick=tickDuelStep(st,duelBody(p),foe.body,nowMs,dt,950);
    if(tick.bite){
      const {share,foe:bitten,heals}=tick.bite;
      if(heals)actor.hp=Math.min(actor.maxHp,Math.round(actor.hp+actor.maxHp*.018));
      if(bitten && share){
        const damage=Math.round(priceUltimate(p.fighterId,st.form,st.snake)*share);
        if(foe.part)foe.part.actor.hp=Math.max(0,foe.part.actor.hp-damage);
        else if(room.bossRaid)room.bossRaid.hp=Math.max(0,room.bossRaid.hp-damage);
        actor.damageDealt+=damage;
        if(foe.part && foe.part.actor.hp<=0){
          if(room.relayState)handleRelayMemberKo(room,foe.part,p.team,nowMs);
          else{
            const winner=resolveAuthoritativeWinner(room,nowMs);
            if(winner!==null)void concludeRoomMatch(room,winner);
          }
        }
      }
      room.snapshotDirty=true;
    }
    if(tick.auto && !pressDuel(room,p,{x:actor.x+Math.sin(actor.facingYaw)*8,z:actor.z+Math.cos(actor.facingYaw)*8},nowMs,true))tick.over=true;
    if(tick.over && p.step===st)p.step=undefined;
    actor.step=stepView(p.step,nowMs);
    room.snapshotDirty=true;
  }

  function handleCombatSpecialEvent(
    room: ActiveRoom,
    p: RoomParticipant,
    msg: Extract<ClientWsPacket, { type: 'combat_input' }>,
    prevState: string,
    prevFormIndex: number,
    nowMs: number
  ): void {
    const actor = p.actor;

    const rawUltCast = msg.ultimateCast ?? msg.attackEvent?.ultimateCast;
    const rawUltDodged = msg.ultimateDodged ?? msg.attackEvent?.ultimateDodged;
    let relayedCombatSync = false;

    if (rawUltCast && typeof rawUltCast === 'object') {
      const accentStr = String(rawUltCast.accent || '');
      const aimed = !room.mobaSim && rawUltCast.target
        ? aimUltimate(ultimateSpec(p.fighterId,actor.formIndex,rawUltCast.subMode==='snakeman'),
            actor,rawUltCast.target,room.mode==='TREASURE_RUSH_2V2'||room.mode==='COOP_BOSS_RAID'?95:65,false)
        : null;
      if (!room.mobaSim && rawUltCast.target && !aimed) return;
      // Further presses never come this way (see moba_step).
      if (aimed && (rawUltCast.stage || p.charge)) return;
      if (aimed && !room.bossRaid) {
        const readyByFighter = p.ultimateReadyByFighter ??= new Map();
        if (actor.hp <= 0 || nowMs < (readyByFighter.get(p.fighterId) ?? 0)) return;
        if (aimed.spec.requiredPassiveStacks &&
            (!p.passive || !canActivatePassive(p.fighterId,p.passive,nowMs))) return;
        actor.ultimateCooldownSec = ultimateCooldownSeconds(aimed.spec,0);
        readyByFighter.set(p.fighterId, nowMs + actor.ultimateCooldownSec * 1000);
        room.snapshotDirty = true;
      }
      const sanitizedCast: UltimateCastNetPayload = {
        skillName: String(rawUltCast.skillName || 'TUYỆT CHIÊU TỐI THƯỢNG').slice(0, 80),
        subtitle: String(
          rawUltCast.subtitle || `${p.fighterId.toUpperCase()} · CHIÊU CUỐI`
        ).slice(0, 96),
        accent: HEX_COLOR_RE.test(accentStr) ? accentStr : '#f59e0b',
        formIndex: Math.max(
          0,
          Math.min(
            5,
            Math.trunc(
              // 3v3: only the server-validated form (locked tiers are rejected by the sim).
              !room.mobaSim && Number.isFinite(Number(rawUltCast.formIndex))
                ? Number(rawUltCast.formIndex)
                : actor.formIndex
            )
          )
        ),
        subMode: rawUltCast.subMode === 'snakeman' ? 'snakeman' : 'boundman',
        characterId: p.fighterId,
        ...(aimed ? {origin:aimed.origin,target:aimed.target,formIndex:actor.formIndex} : {}),
      };
      if(aimed && p.passive && actor.hp>0 && activatePassive(p.fighterId,p.passive,nowMs,aimed.spec)){
        actor.passive=passiveView(p.fighterId,p.passive,nowMs);
        room.snapshotDirty=true;
      }
      const snake = rawUltCast.subMode === 'snakeman';
      if (aimed) {
        p.step = Object.assign(openStep(p.fighterId,actor.formIndex,snake,aimed,nowMs),{form:actor.formIndex,snake});
        aimed.share = p.step.plan.first;
        p.charge = undefined;
        if (p.step.plan.kind === 'charge') {
          p.charge = {at:nowMs,cast:aimed};
          sanitizedCast.power = 0;
        }
        actor.step = stepView(p.step,nowMs);
      }
      room.activeUltimates ??= { 1: null, 2: null };
      room.activeUltimates[p.team] = {
        casterUid: p.uid,
        // An R that is held back lands nothing before it is let go.
        castAtMs: p.charge ? nowMs + 60_000 : nowMs,
        castForm: actor.formIndex,
        snake,
        aim: aimed ?? undefined,
        damageApplied: 0,
        dodged: false,
        pendingLethal: false,
      };
      p.lastCombatRelayAtMs = nowMs;
      relayedCombatSync = true;
      const ultCastSyncPkt: Extract<ServerWsPacket, { type: 'combat_sync' }> = {
        type: 'combat_sync',
        roomCode: room.roomCode,
        senderUid: p.uid,
        senderSlot: p.slot,
        senderTeam: p.team,
        x: actor.x,
        y: actor.y,
        z: actor.z,
        facingYaw: actor.facingYaw,
        state: actor.state,
        formIndex: actor.formIndex,
        hp: actor.hp,
        rage: actor.rage,
        skillEnergy: actor.skillEnergy,
        ultimateCast: sanitizedCast,
      };
      if (room.mobaSim) {
        broadcastMobaCombatSyncRaw(room, p, JSON.stringify(ultCastSyncPkt), false, false, nowMs);
      } else {
        broadcastToRoom(room, ultCastSyncPkt, false, p.uid);
      }
    }

    if (rawUltDodged === true) {
      room.ultimateDodgeShieldUntilMs ??= { 1: 0, 2: 0 };
      room.ultimateDodgeShieldUntilMs[p.team] = Math.max(
        room.ultimateDodgeShieldUntilMs[p.team] ?? 0,
        nowMs + 3_600
      );
      const enemyTeam: 1 | 2 = p.team === 1 ? 2 : 1;
      const enemyUlt = room.activeUltimates?.[enemyTeam];
      if (enemyUlt && nowMs - enemyUlt.castAtMs <= 4_500) {
        enemyUlt.dodged = true;
        enemyUlt.pendingLethal = false;
        if (!room.mobaSim && enemyUlt.damageApplied > 0) {
          actor.hp = Math.min(actor.maxHp, actor.hp + enemyUlt.damageApplied);
          if (room.relayState) {
            const activeSlot = getActiveRelaySlot(room.relayState, p.team);
            const activeMem = room.relayState.members.find(
              (m) => m.team === p.team && m.slot === activeSlot
            );
            if (activeMem) activeMem.hp = actor.hp;
          }
          const enemyCaster = getParticipantByUid(room, enemyUlt.casterUid);
          if (enemyCaster) {
            enemyCaster.actor.damageDealt = Math.max(
              0,
              enemyCaster.actor.damageDealt - enemyUlt.damageApplied
            );
          }
          enemyUlt.damageApplied = 0;
          room.snapshotDirty = true;
        }
      }
      p.lastCombatRelayAtMs = nowMs;
      relayedCombatSync = true;
      const ultDodgeSyncPkt: Extract<ServerWsPacket, { type: 'combat_sync' }> = {
        type: 'combat_sync',
        roomCode: room.roomCode,
        senderUid: p.uid,
        senderSlot: p.slot,
        senderTeam: p.team,
        x: actor.x,
        y: actor.y,
        z: actor.z,
        facingYaw: actor.facingYaw,
        state: actor.state,
        formIndex: actor.formIndex,
        hp: actor.hp,
        rage: actor.rage,
        skillEnergy: actor.skillEnergy,
        ultimateDodged: true,
      };
      if (room.mobaSim) {
        broadcastMobaCombatSyncRaw(room, p, JSON.stringify(ultDodgeSyncPkt), false, false, nowMs);
      } else {
        broadcastToRoom(room, ultDodgeSyncPkt, false, p.uid);
      }
    } else if (rawUltDodged === false && !room.mobaSim) {
      const enemyTeam: 1 | 2 = p.team === 1 ? 2 : 1;
      const enemyUlt = room.activeUltimates?.[enemyTeam];
      if (enemyUlt && enemyUlt.pendingLethal && !enemyUlt.dodged) {
        enemyUlt.pendingLethal = false;
        actor.hp = 0;
        room.snapshotDirty = true;
        if (room.relayState && !p.isBot) {
          handleRelayMemberKo(room, p, enemyTeam, nowMs);
          return;
        }
        if (
          (room.mode === 'RANKED_1V1' || room.mode === 'RANKED_3V3') &&
          !p.isBot
        ) {
          void concludeRoomMatch(room, enemyTeam);
          return;
        }
      }
    }

    let relayedAttackEvent:
      | {
          targetUid?: string;
          damage: number;
          comboCount: number;
          moveName: string;
        }
      | undefined;

    // A cast announcement may also contain a zero-damage legacy attack envelope.
    // It must never consume the impact hit or start its cooldown.
    if (msg.attackEvent && !rawUltCast?.target) {
      const safeMoveName = String(msg.attackEvent.moveName || 'attack').slice(0, 48);
      const safeSkillId =
        typeof msg.attackEvent.skillId === 'string' && msg.attackEvent.skillId
          ? msg.attackEvent.skillId.slice(0, 48)
          : undefined;
      const clampedCombo = Math.min(250, Math.trunc(Number(msg.attackEvent.comboCount) || 0));

      // Resolve authoritative target position for server-side range verification (P0-2)
      const explicitTargetUid =
        typeof msg.attackEvent.targetUid === 'string' && msg.attackEvent.targetUid
          ? msg.attackEvent.targetUid.slice(0, 48)
          : undefined;
      let targetPart = explicitTargetUid
        ? getParticipantByUid(room, explicitTargetUid)
        : undefined;
      if (!targetPart && !room.bossRaid) {
        targetPart = room.mobaSim
          ? findFirstEnemyParticipant(room, p.team)
          : findActiveEnemyParticipant(room, p.team);
      }
      const targetPos = room.bossRaid
        ? { x: room.bossRaid.x, z: room.bossRaid.z }
        : targetPart
          ? { x: targetPart.actor.x, z: targetPart.actor.z }
          : null;

      // P0-2: Server computes authoritative damage from character skill table & validates cooldown + range.
      // Client-sent `msg.attackEvent.damage` is completely ignored!
      const ac = (p.antiCheat ??= createActorAntiCheatState(actor.x, actor.y, actor.z));
      const pending = room.activeUltimates?.[p.team];
      const aimed = safeSkillId==='O_ult' && pending?.casterUid===p.uid ? pending.aim : undefined;
      let pulse=0;
      if (aimed && pending) {
        const delay=nowMs-pending.castAtMs-aimed.spec.windup*1000;
        const channel=aimed.spec.channel;
        if (pending.resolved || delay < -150 || delay>channelDuration(aimed.spec)*1000+(channel?450:950) || !targetPos) return;
        if (channel) {
          // Server clock only. Assign jitter to the nearest beat, once per cast.
          pulse=Math.min(channel.pulses-1,Math.max(0,Math.round(delay/(channel.interval*1000))));
          if (pulse<=(pending.lastPulse??-1)) return;
        }
      }
      const chargedBasic=!aimed && !safeSkillId && !!p.passive?.drops?.charged;
      const atkVerdict = validateAndPriceAttack({
        bonusReach:chargedBasic?dropReach(p.passive?.drops):0,
        aimed, snake:pending?.snake, pulse, continuation:!!aimed?.spec.channel && pending?.lastPulse!==undefined,
        ownedCustomSkills: p.matchSkills ?? liveOpsStore.getSnapshot().users[p.uid]?.ownedCustomSkills,
        state: ac,
        fighterId: p.fighterId,
        formIndex: aimed ? pending?.castForm ?? actor.formIndex : actor.formIndex,
        moveName: safeMoveName,
        skillId: safeSkillId,
        attackerPos: { x: actor.x, z: actor.z },
        targetPos,
        targetUid: room.bossRaid ? 'boss' : targetPart?.uid ?? explicitTargetUid ?? 'unknown',
        uid: p.uid,
        roomCode: room.roomCode,
        mode: room.mode,
        nowMs,
        formNeutral: Boolean(room.mobaSim),
      });
      const firstUltimateHit=pending?.lastPulse===undefined;
      if (atkVerdict.accepted && aimed && pending) {
        pending.lastPulse=pulse;
        pending.resolved=pulse===(aimed.spec.channel?.pulses??1)-1;
      }
      if (atkVerdict.flagged) {
        room.rankedInvalidated = true;
      }

      let clampedDmg = !atkVerdict.accepted ? 0 :
        aimed && targetPart && !room.bossRaid
          ? ultimateDamage(aimed,targetPart.actor,actor,targetPart.actor,atkVerdict.damage)
          : atkVerdict.damage;
      if (atkVerdict.accepted && clampedCombo > actor.maxCombo) {
        actor.maxCombo = clampedCombo;
      }
      relayedAttackEvent = atkVerdict.accepted
        ? {
            ...(explicitTargetUid ? { targetUid: explicitTargetUid } : {}),
            damage: clampedDmg,
            comboCount: clampedCombo,
            moveName: safeMoveName,
          }
        : undefined;

      if (room.mobaSim && clampedDmg > 0) {
        actor.damageDealt += clampedDmg;
        const enemy = findFirstEnemyParticipant(room, p.team);
        const targetUid = msg.attackEvent.targetUid ?? enemy?.uid;
        if (targetUid) {
          room.mobaSim.handleAttackEntity(
            p.uid,
            'hero',
            targetUid,
            clampedDmg,
            safeMoveName,
            nowMs,
            (msg.attackEvent as { skillSlot?: string }).skillSlot ?? safeSkillId
          );
        }
      } else if (room.bossRaid && clampedDmg > 0) {
        actor.damageDealt += clampedDmg;
        room.bossRaid.hp = Math.max(0, room.bossRaid.hp - clampedDmg);
        const board = room.bossRaid.dpsBoard;
        for (let i = 0; i < board.length; i++) {
          if (board[i].uid === p.uid) {
            board[i].damage = Math.round(board[i].damage + clampedDmg);
            break;
          }
        }
      } else if (clampedDmg > 0) {
        const enemy = findActiveEnemyParticipant(room, p.team);
        if (enemy) {
          const activeUlt = room.activeUltimates?.[p.team];
          const inUltWindow = Boolean(activeUlt && !activeUlt.aim && nowMs - activeUlt.castAtMs <= 3_800);
          const defenderDodgedShield =
            (room.ultimateDodgeShieldUntilMs?.[enemy.team] ?? 0) > nowMs;

          if (defenderDodgedShield || (inUltWindow && activeUlt?.dodged)) {
            return;
          }

          if(!aimed && p.passive)clampedDmg+=signatureBonus(p.passive.signature,nowMs,enemy.actor);
          if(chargedBasic && p.passive)clampedDmg+=dropDamage(p.passive.drops,enemy.actor.maxHp);
          if(room.treasureRush && !aimed && safeSkillId!=='O_ult' && actor.hp>0 && enemy.actor.hp>0){
            const passive=p.passive??=createPassive();
            chargePassive(p.fighterId,passive,nowMs,{kind:'hero_hit',slot:safeSkillId,
              distanceM:enemy?Math.hypot(enemy.actor.x-actor.x,enemy.actor.z-actor.z):undefined});
            actor.passive=passiveView(p.fighterId,passive,nowMs);
          }
          if(!room.treasureRush && actor.hp>0 && enemy.actor.hp>0) {
            if(enemy.passive && phased(enemy.fighterId,enemy.passive,nowMs))return;
            if(enemy.passive && answerBlow(enemy.passive,nowMs,p.uid)){
              if(relayedAttackEvent)relayedAttackEvent.damage=0;
              clampedDmg=0;
            }else if(aimed && !aimed.stage)stepHit(p.step,enemy.uid,nowMs);
            if(enemy.passive){
              chargePassive(enemy.fighterId,enemy.passive,nowMs,{kind:'damage_taken'});
              clampedDmg=passiveDamage(enemy.fighterId,enemy.passive,nowMs,enemy.actor.hp,clampedDmg,p.uid);
              enemy.actor.passive=passiveView(enemy.fighterId,enemy.passive,nowMs);
              room.snapshotDirty=true;
            }
            if(relayedAttackEvent)relayedAttackEvent.damage=clampedDmg;
            if(clampedDmg>0){
              const passive=p.passive??=createPassive();
              if(aimed)rewardPassive(p.fighterId,passive,nowMs,clampedDmg>=enemy.actor.hp);
              else if(safeSkillId!=='O_ult')chargePassive(p.fighterId,passive,nowMs,{kind:'hero_hit',slot:safeSkillId,
                distanceM:Math.hypot(enemy.actor.x-actor.x,enemy.actor.z-actor.z)});
              actor.passive=passiveView(p.fighterId,passive,nowMs);
            }
          }
          if(clampedDmg>0 && actor.hp>0 && enemy.actor.hp>0){
            const passive=p.passive??=createPassive();
            const victim={x:enemy.actor.x,z:enemy.actor.z,hp:Math.max(0,enemy.actor.hp-clampedDmg),maxHp:enemy.actor.maxHp};
            const reward=signatureHit(p.fighterId,passive.signature,nowMs,actor,victim,enemy.actor.hp,safeSkillId,aimed,pulse);
            actor.hp=Math.min(actor.maxHp,actor.hp+reward.heal);
            const timers=p.ultimateReadyByFighter;
            if(reward.refund && timers)timers.set(p.fighterId,Math.max(nowMs,(timers.get(p.fighterId)??0)-reward.refund*1000));
            addSignatureStacks(p.fighterId,passive,reward.stacks,nowMs);
            actor.passive=passiveView(p.fighterId,passive,nowMs);
          }
          if(!aimed && clampedDmg>0 && actor.hp>0 && enemy.actor.hp>0){
            if(chargedBasic && p.passive)spendDrop(p.passive);
            if(p.fighterId==='robin_bloom' && (safeSkillId==='U_neutral'||safeSkillId==='link_U_neutral')){
              const passive=p.passive??=createPassive();
              if(!passive.drops && nowMs>=passive.dropsReadyAt){
                passive.drops=createDrops(p.fighterId,undefined,actor,enemy.actor,room.treasureRush?95:65,false);
                passive.dropsReadyAt=nowMs+3000;
              }
            }
            if(p.passive)actor.passive=passiveView(p.fighterId,p.passive,nowMs);
          }
          if(aimed && clampedDmg>0 && actor.hp>0 && enemy.actor.hp>0) {
            if(p.fighterId==="brook_soul" && pending && !pending.dropped){
              pending.dropped=true;
              const passive=p.passive??=createPassive();
              passive.drops=createDrops(p.fighterId,aimed,actor,enemy.actor,room.treasureRush?95:65,false);
              actor.passive=passiveView(p.fighterId,passive,nowMs);
            }
            const lost=Math.min(enemy.actor.hp,clampedDmg);
            const restored=drainHeal(aimed.spec,lost)+(aimed.stage && p.step?.plan.drains?Math.round(lost*.45):0)+
              (firstUltimateHit?supportHeal(aimed.spec,actor):0);
            actor.hp=Math.min(actor.maxHp,actor.hp+restored);
          }
          if (inUltWindow && activeUlt && !enemy.isBot) {
            const prevHp = enemy.actor.hp;
            if (prevHp - clampedDmg <= 0 && nowMs - activeUlt.castAtMs < 3_400) {
              const applied = Math.max(0, prevHp - 1);
              enemy.actor.hp = Math.min(prevHp, 1);
              actor.damageDealt += applied;
              activeUlt.damageApplied += applied;
              activeUlt.pendingLethal = true;
            } else {
              const applied = Math.min(prevHp, clampedDmg);
              enemy.actor.hp = Math.max(0, prevHp - clampedDmg);
              actor.damageDealt += clampedDmg;
              activeUlt.damageApplied += applied;
            }
          } else {
            actor.damageDealt += clampedDmg;
            enemy.actor.hp = Math.max(0, enemy.actor.hp - clampedDmg);
          }
          room.snapshotDirty = true;

          if (room.relayState) {
            const enemyActiveSlot = getActiveRelaySlot(room.relayState, enemy.team);
            const enemyMem = room.relayState.members.find(
              (m) => m.team === enemy.team && m.slot === enemyActiveSlot
            );
            if (enemyMem) {
              enemyMem.hp = Math.max(0, enemy.actor.hp);
            }
            if (enemy.actor.hp <= 0) {
              rewardStep(p.step,nowMs);
              handleRelayMemberKo(room, enemy, p.team, nowMs);
            }
          } else if (enemy.actor.hp <= 0) {
            const winner = resolveAuthoritativeWinner(room, nowMs);
            if (winner !== null) {
              void concludeRoomMatch(room, winner);
            }
          }
        }
      }
    }

    // Ultra-low-latency direct combat_sync relay to other room participants:
    // - 0ms instant relay for attackEvent, form switches, or discrete combat state transitions
    // - <= 28ms rate-limited relay for continuous movement/pose deltas (zero object allocation on movement fast path!)
    if (!relayedCombatSync && room.phase === 'ACTIVE') {
      const isDiscreteInstant =
        relayedAttackEvent !== undefined ||
        actor.formIndex !== prevFormIndex ||
        (actor.state !== prevState && isDiscreteCombatState(actor.state));

      if (!isDiscreteInstant && nowMs - p.lastCombatRelayAtMs < COMBAT_RELAY_MIN_INTERVAL_LOW_LOAD_MS) {
        return;
      }

      if (!relayedAttackEvent) {
        // Movement/state fast path: zero intermediate object allocation + direct RFC 6455 pre-framed write!
        const parts = room.participants;
        if (!room.mobaSim && parts.length === 2) {
          const other = parts[0] === p ? parts[1] : parts[0];
          if (other.isBot) return;
          const resolvedOtherClient =
            other.client && other.client.ws.readyState === WebSocket.OPEN
              ? other.client
              : pickOpenClientForUid(other.uid);
          if (resolvedOtherClient) {
            other.client = resolvedOtherClient;
          }
          const targetWs = resolvedOtherClient?.ws;
          if (targetWs) {
            if (isSocketReceptiveFast(targetWs, VOLATILE_MAX_BUFFERED)) {
              p.lastCombatRelayAtMs = nowMs;
              const knownStateJson = COMMON_COMBAT_STATE_JSON.get(actor.state);
              const stateJson = knownStateJson ?? JSON.stringify(actor.state);
              const isAscii = p.uidIsAscii && knownStateJson !== undefined;
              const encoded = `{"type":"combat_sync","roomCode":"${room.roomCode}","senderUid":${p.uidJson},"senderSlot":${p.slot},"senderTeam":${p.team},"x":${actor.x},"y":${actor.y},"z":${actor.z},"facingYaw":${actor.facingYaw},"state":${stateJson},"formIndex":${actor.formIndex},"hp":${actor.hp},"rage":${actor.rage},"skillEnergy":${actor.skillEnergy}}`;
              writePreFramedToSocket(
                targetWs,
                encodeWsTextFrame(encoded, isAscii),
                encoded,
                VOLATILE_MAX_BUFFERED
              );
            }
            return;
          }
        }
        if (!hasReceptiveRoomClient(room, true, p.uid)) return;
        p.lastCombatRelayAtMs = nowMs;
        const knownStateJson = COMMON_COMBAT_STATE_JSON.get(actor.state);
        const stateJson = knownStateJson ?? JSON.stringify(actor.state);
        const isAscii = p.uidIsAscii && knownStateJson !== undefined;
        const encoded = `{"type":"combat_sync","roomCode":"${room.roomCode}","senderUid":${p.uidJson},"senderSlot":${p.slot},"senderTeam":${p.team},"x":${actor.x},"y":${actor.y},"z":${actor.z},"facingYaw":${actor.facingYaw},"state":${stateJson},"formIndex":${actor.formIndex},"hp":${actor.hp},"rage":${actor.rage},"skillEnergy":${actor.skillEnergy}}`;
        if (room.mobaSim) {
          broadcastMobaCombatSyncRaw(room, p, encoded, true, isAscii, nowMs);
        } else {
          broadcastRawToRoom(room, encoded, true, p.uid, isAscii);
        }
      } else {
        const isReliableAttack = relayedAttackEvent.damage > 0;
        p.lastCombatRelayAtMs = nowMs;
        const knownStateJson = COMMON_COMBAT_STATE_JSON.get(actor.state);
        const moveAscii = SAFE_ASCII_JSON_RE.test(relayedAttackEvent.moveName);
        const targetAscii =
          relayedAttackEvent.targetUid === undefined ||
          SAFE_ASCII_JSON_RE.test(relayedAttackEvent.targetUid);
        if (p.uidIsAscii && knownStateJson !== undefined && moveAscii && targetAscii) {
          const prefix =
            p.combatSyncPrefix ||
            `{"type":"combat_sync","roomCode":"${room.roomCode}","senderUid":${p.uidJson},"senderSlot":${p.slot},"senderTeam":${p.team},"x":`;
          const targetPart = relayedAttackEvent.targetUid
            ? `"targetUid":"${relayedAttackEvent.targetUid}",`
            : '';
          const encoded = `${prefix}${actor.x},"y":${actor.y},"z":${actor.z},"facingYaw":${actor.facingYaw},"state":${knownStateJson},"formIndex":${actor.formIndex},"hp":${actor.hp},"rage":${actor.rage},"skillEnergy":${actor.skillEnergy},"attackEvent":{${targetPart}"damage":${relayedAttackEvent.damage},"comboCount":${relayedAttackEvent.comboCount},"moveName":"${relayedAttackEvent.moveName}"}}`;
          if (room.mobaSim) {
            broadcastMobaCombatSyncRaw(room, p, encoded, !isReliableAttack, true, nowMs);
          } else {
            broadcastRawToRoom(room, encoded, !isReliableAttack, p.uid, true);
          }
        } else {
          const syncPkt: Extract<ServerWsPacket, { type: 'combat_sync' }> = {
            type: 'combat_sync',
            roomCode: room.roomCode,
            senderUid: p.uid,
            senderSlot: p.slot,
            senderTeam: p.team,
            x: actor.x,
            y: actor.y,
            z: actor.z,
            facingYaw: actor.facingYaw,
            state: actor.state,
            formIndex: actor.formIndex,
            hp: actor.hp,
            rage: actor.rage,
            skillEnergy: actor.skillEnergy,
            attackEvent: relayedAttackEvent,
          };
          if (room.mobaSim) {
            broadcastMobaCombatSyncRaw(
              room,
              p,
              JSON.stringify(syncPkt),
              !isReliableAttack,
              false,
              nowMs
            );
          } else {
            broadcastToRoom(room, syncPkt, !isReliableAttack, p.uid);
          }
        }
      }
    }
  }

  /**
   * Puts a person back into the room they belong to: after a broken connection, a reloaded page, or on their wish.
   * False: there is no such room any more.
   */
  const returnToRoom = (client: ConnectedClient, uid: string, nowMs: number): boolean => {
    const room = roomByUserUid.get(uid);
    const found = room && rooms.has(room.roomCode) && room.phase !== 'FINISHED' ? getParticipantByUid(room, uid) : undefined;
    if (!room || !found) return false;
    const { ws } = client;
    found.client = client;
    found.disconnectedAtMs = null;
    client.roomCode = room.roomCode;
    room.lastActivityAtMs = nowMs;
    if (room.phase === 'WAITING_PRIVATE') {
      emitPrivateRoomReady(room, nowMs);
    } else if (room.phase === 'DRAFT') {
      emitDraftState(room);
    } else if (room.phase === 'ACTIVE') {
      client.activeRoom = room;
      client.activeParticipant = found;
      if (room.regionLink) {
        room.regionLink.rejoin(uid);
      } else {
        sendPacket(ws, buildMatchStartPacketForTeam(room, found.team));
        if (room.mode === 'RANKED_3V3' && room.mobaSim) {
          room.mobaSim.setHeroConnected(uid, true, nowMs);
          sendPacket(ws, room.mobaSim.buildTeamSnapshot(found.team, true, nowMs));
        } else if (room.relayState) {
          const member = room.relayState.members.find((m) => m.uid === uid);
          if (member && !found.isBot) member.isBot = false;
          sendPacket(ws, { type: 'relay_state', roomCode: room.roomCode, relay: room.relayState });
        } else {
          room.snapshotDirty = true;
        }
      }
    }
    if (!found.isBot) sendVoiceRoomPeersToParticipant(room, found, computeEffectiveVoiceTeam(room, found));
    return true;
  };

  // Separated cold-path handler for lobby/room/queue/draft packets so V8 TurboFan keeps `onWsMessage` tiny & hot!
  function handleControlWsPacket(
    client: ConnectedClient,
    ws: WebSocket,
    rawType: string,
    rawObj: Record<string, unknown>,
    nowMs: number
  ): void {
      if (rawType === 'ping') {
        sendPacket(
          ws,
          {
            type: 'pong',
            clientTime: Number(rawObj.clientTime) || nowMs,
            serverTime: nowMs,
          },
          true
        );
        return;
      }

      if (rawType === 'auth') {
        const token = typeof rawObj.token === 'string' ? rawObj.token : '';
        const session = verifySessionToken(token);
        if (!session || !liveOpsStore.getSnapshot().users[session.uid]) {
          sendPacket(ws, {
            type: 'error_notice',
            message: 'Xác thực kết nối Realtime thất bại.',
          });
          return;
        }
        if (client.uid && client.uid !== session.uid) {
          dequeueClient(client);
          removeClientFromWaitingRoom(client);
        }
        bindClientUid(client, session.uid);

        const onlinePlayers = computeOnlinePlayersCount();
        sendPacket(ws, {
          type: 'auth_ok',
          uid: session.uid,
          onlinePlayers,
        });

        const activeRoom = roomByUserUid.get(session.uid);
        if (nodes.length && !activeRoom?.regionLink) sendPacket(ws, { type:'region_probe', nodes:probeNodes });
        returnToRoom(client, session.uid, nowMs);

        schedulePresenceBroadcast();
        return;
      }

      if (!client.uid) return;

      // Online play belongs to accounts: a guest may look around and train, nothing more.
      if (
        GUEST_CLOSED_PACKETS.has(rawType) &&
        liveOpsStore.getSnapshot().users[client.uid]?.isGuest
      ) {
        sendPacket(ws, {
          type: 'error_notice',
          message: 'Chưa đăng nhập chỉ có thể Đấu Tập. Hãy đăng nhập hoặc đăng ký để chơi trực tuyến!',
        });
        return;
      }

      // Support extended Squad Room packets (`CREATE_SQUAD_ROOM`, `JOIN_SQUAD_ROOM`, `START_SQUAD_QUEUE`, `FORCE_AUTO_FILL_QUEUE`, `LEAVE_SQUAD_ROOM`) alongside standard packets
      if (
        rawType === 'room_create_private' ||
        rawType === 'CREATE_SQUAD_ROOM' ||
        rawType === 'squad_room_create'
      ) {
        try {
          const rawMode = rawObj.mode ?? rawObj.queueMode;
          const safeMode: OnlineQueueMode =
            rawMode !== undefined ? normalizeOnlineQueueMode(rawMode) : 'RANKED_1V1';
          const fighterId: FighterId = ALL_FIGHTER_IDS.includes(rawObj.fighterId as FighterId)
            ? (rawObj.fighterId as FighterId)
            : client.fighterId;
          const squadIds =
            safeMode === 'RANKED_1V1'
              ? normalizeUniqueSquadIds(rawObj.squadIds, fighterId)
              : parseSquadIds(rawObj.squadIds, fighterId);
          const skinId =
            typeof rawObj.skinId === 'string' && rawObj.skinId
              ? rawObj.skinId
              : client.skinId || 'skin_default';
          const autoFillBots = Boolean(rawObj.autoFillBots);

          createWaitingRoomInternal(client.uid, client, {
            mode: safeMode,
            fighterId: safeMode === 'RANKED_1V1' ? squadIds[0] : fighterId,
            squadIds,
            skinId,
            autoFillBots,
          });
        } catch (err) {
          sendPacket(ws, {
            type: 'error_notice',
            message: err instanceof Error ? err.message : 'Không thể khởi tạo phòng chờ.',
          });
        }
        return;
      }

      if (
        rawType === 'room_join_private' ||
        rawType === 'JOIN_SQUAD_ROOM' ||
        rawType === 'squad_room_join'
      ) {
        const cleanCode = String(rawObj.roomCode ?? rawObj.code ?? '').trim().toUpperCase();
        const fighterId: FighterId = ALL_FIGHTER_IDS.includes(rawObj.fighterId as FighterId)
          ? (rawObj.fighterId as FighterId)
          : client.fighterId;
        const squadIds = parseSquadIds(rawObj.squadIds, fighterId);
        const skinId =
          typeof rawObj.skinId === 'string' && rawObj.skinId
            ? rawObj.skinId
            : client.skinId || 'skin_default';

        try {
          joinWaitingRoomInternal(client.uid, cleanCode, client, {
            fighterId,
            squadIds,
            skinId,
          });
        } catch (err) {
          sendPacket(ws, {
            type: 'error_notice',
            message:
              err instanceof Error
                ? err.message
                : `Phòng ${cleanCode} không tồn tại hoặc đã đầy.`,
          });
        }
        return;
      }

      if (
        rawType === 'room_add_bot' ||
        rawType === 'room_remove_bot' ||
        rawType === 'room_fill_bots'
      ) {
        const requestedCode =
          typeof rawObj.roomCode === 'string' ? rawObj.roomCode.trim().toUpperCase() : '';
        const room =
          (requestedCode ? rooms.get(requestedCode) : undefined) ??
          (client.roomCode ? rooms.get(client.roomCode) : undefined) ??
          roomByUserUid.get(client.uid);
        if (!room || room.phase !== 'WAITING_PRIVATE') return;
        if (room.hostUid !== client.uid) {
          sendPacket(ws, {
            type: 'error_notice',
            message: 'Chỉ Chủ Phòng mới có thể thêm hoặc xóa Bot trong phòng.',
          });
          return;
        }

        const blueprint = getModeSlotBlueprint(room.mode);
        const humanParticipants = room.participants.filter((p) => !p.isBot);
        const avgBounty =
          humanParticipants.length > 0
            ? Math.round(
                humanParticipants.reduce((sum, p) => sum + p.profile.bountyElo, 0) /
                  humanParticipants.length
              )
            : INITIAL_BOUNTY_ELO;

        if (rawType === 'room_remove_bot') {
          const removeAll = Boolean(rawObj.all) || rawObj.uid === 'ALL';
          const targetUid = typeof rawObj.uid === 'string' ? rawObj.uid : '';
          const targetSlot = Number(rawObj.slot);
          const beforeCount = room.participants.length;
          for (let i = room.participants.length - 1; i >= 0; i--) {
            const p = room.participants[i];
            if (!p.isBot) continue;
            const match =
              removeAll ||
              (targetUid && p.uid === targetUid) ||
              (Number.isFinite(targetSlot) && targetSlot > 0 && p.slot === targetSlot);
            if (!match) continue;
            room.participants.splice(i, 1);
            delete room.shipVotes[p.uid];
            if (roomByUserUid.get(p.uid) === room) {
              roomByUserUid.delete(p.uid);
            }
          }
          if (room.participants.length !== beforeCount) {
            room.participants.sort((a, b) => a.slot - b.slot);
            syncRoomParticipantCaches(room);
            room.lastActivityAtMs = nowMs;
            recomputeRoomSelectedShip(room);
            emitPrivateRoomReady(room, nowMs);
          }
          return;
        }

        if (rawType === 'room_fill_bots') {
          let addedAny = false;
          for (const seatMeta of blueprint) {
            if (room.participants.some((p) => p.slot === seatMeta.slot)) continue;
            room.participants.push(createSeatBot(room.mode, seatMeta, avgBounty, room.participants));
            addedAny = true;
          }
          if (addedAny) {
            room.participants.sort((a, b) => a.slot - b.slot);
            syncRoomParticipantCaches(room);
            room.lastActivityAtMs = nowMs;
            recomputeRoomSelectedShip(room);
            emitPrivateRoomReady(room, nowMs);
          }
          return;
        }

        // room_add_bot (explicit slot / explicit team / balanced auto-seat / replace reroll)
        const reqSlot = Number(rawObj.slot);
        const reqTeam = rawObj.team === 1 || rawObj.team === 2 ? rawObj.team : undefined;
        const replaceExisting = Boolean(rawObj.replace);
        const excluded = new Set(room.participants.map((p) => p.fighterId));

        if (replaceExisting && Number.isFinite(reqSlot) && reqSlot > 0) {
          const existingBotIdx = room.participants.findIndex(
            (p) => p.isBot && p.slot === reqSlot
          );
          if (existingBotIdx >= 0) {
            const [removed] = room.participants.splice(existingBotIdx, 1);
            if (removed) {
              excluded.add(removed.fighterId);
              delete room.shipVotes[removed.uid];
              if (roomByUserUid.get(removed.uid) === room) {
                roomByUserUid.delete(removed.uid);
              }
            }
          }
        }

        let targetSeat =
          Number.isFinite(reqSlot) && reqSlot > 0
            ? blueprint.find(
                (b) =>
                  b.slot === reqSlot && !room.participants.some((p) => p.slot === b.slot)
              )
            : undefined;
        if (!targetSeat && reqTeam !== undefined) {
          targetSeat = blueprint.find(
            (b) =>
              b.team === reqTeam && !room.participants.some((p) => p.slot === b.slot)
          );
        }
        if (!targetSeat) {
          const t1Count = room.participants.filter((p) => p.team === 1).length;
          const t2Count = room.participants.filter((p) => p.team === 2).length;
          const openSeats = blueprint.filter(
            (b) => !room.participants.some((p) => p.slot === b.slot)
          );
          if (openSeats.length > 0) {
            targetSeat =
              t2Count < t1Count
                ? openSeats.find((b) => b.team === 2) ?? openSeats[0]
                : openSeats[0];
          }
        }
        if (!targetSeat) {
          sendPacket(ws, {
            type: 'error_notice',
            message: 'Phòng đã đủ vị trí — hãy xóa bớt Bot nếu muốn đổi.',
          });
          emitPrivateRoomReady(room, nowMs);
          return;
        }

        const botPart = createSmartBotParticipant(
          targetSeat.slot,
          targetSeat.team,
          avgBounty,
          excluded,
          room.mode === 'RANKED_3V3'
            ? pickMobaBotHero(
                room.participants.filter((p) => p.team === targetSeat.team).map((p) => p.fighterId),
                [...excluded]
              )
            : undefined
        );
        const reqFighter = rawObj.fighterId as FighterId | undefined;
        if (reqFighter && ALL_FIGHTER_IDS.includes(reqFighter)) {
          botPart.fighterId = reqFighter;
          botPart.actor.fighterId = reqFighter;
          botPart.profile.showcaseFighterId = reqFighter;
          if (botPart.squadIds.length > 0) {
            botPart.squadIds = normalizeUniqueSquadIds(botPart.squadIds, reqFighter);
          }
        }
        room.participants.push(botPart);
        room.participants.sort((a, b) => a.slot - b.slot);
        syncRoomParticipantCaches(room);
        room.lastActivityAtMs = nowMs;
        recomputeRoomSelectedShip(room);
        emitPrivateRoomReady(room, nowMs);
        return;
      }

      if (
        rawType === 'START_SQUAD_QUEUE' ||
        rawType === 'START_SQUAD_MATCH' ||
        rawType === 'FORCE_AUTO_FILL_QUEUE' ||
        rawType === 'force_auto_fill_queue' ||
        rawType === 'start_private_room_match'
      ) {
        const requestedCode =
          typeof rawObj.roomCode === 'string' ? rawObj.roomCode.trim().toUpperCase() : '';
        let room =
          (requestedCode ? rooms.get(requestedCode) : undefined) ??
          (client.roomCode ? rooms.get(client.roomCode) : undefined) ??
          roomByUserUid.get(client.uid);

        const isForceAutoFillType =
          rawType === 'FORCE_AUTO_FILL_QUEUE' || rawType === 'force_auto_fill_queue';

        if (!room && isForceAutoFillType) {
          const fallbackMode = rawObj.mode ?? rawObj.queueMode;
          room = createWaitingRoomInternal(client.uid, client, {
            mode:
              fallbackMode !== undefined
                ? normalizeOnlineQueueMode(fallbackMode)
                : 'RANKED_1V1',
          });
        }
        if (!room || room.phase !== 'WAITING_PRIVATE') return;

        if (rawObj.mode !== undefined || rawObj.queueMode !== undefined) {
          const normalizedReqMode = normalizeOnlineQueueMode(rawObj.mode ?? rawObj.queueMode);
          if (room.mode !== normalizedReqMode && room.participants.length <= 1) {
            room.mode = normalizedReqMode;
            room.queueMode = normalizedReqMode;
            room.maxMembers = getSquadRoomMaxMembers(normalizedReqMode);
          }
        }

        if (rawObj.autoFillBots !== undefined) {
          room.autoFillBots = Boolean(rawObj.autoFillBots);
        }

        // Legacy `start_private_room_match` without explicit `autoFill: false` backfills/starts seamlessly;
        // `START_SQUAD_QUEUE` enforces `members.length >= maxMembers` when `autoFill` is false/omitted!
        const explicitAutoFill =
          isForceAutoFillType ||
          Boolean(rawObj.autoFillBots) ||
          Boolean(room.autoFillBots) ||
          rawObj.autoFill === true ||
          (rawType === 'start_private_room_match' && rawObj.autoFill !== false);
        const strictSeatCheck =
          !isForceAutoFillType &&
          !rawObj.autoFillBots &&
          !room.autoFillBots &&
          (rawType === 'START_SQUAD_QUEUE' ||
            rawType === 'START_SQUAD_MATCH' ||
            rawObj.autoFill === false);

        const allSeatsFilled = getModeSlotBlueprint(room.mode).every((b) =>
          room.participants.some((p) => p.slot === b.slot)
        );

        if (
          allSeatsFilled ||
          (rawType === 'start_private_room_match' && rawObj.autoFill === undefined) ||
          (Boolean(room.autoFillBots) &&
            (room.mode !== 'RANKED_3V3' || (room.isPrivate && !room.matchedViaQueue)))
        ) {
          // Instant start when all seats are filled (humans + host-added bots) or autoFillBots enabled
          transitionPrivateRoomToDraft(room, nowMs);
          return;
        }

        const res = startSquadRoomQueue(room, client.uid, {
          autoFill: explicitAutoFill,
          strictSeatCheck,
          nowMs,
        });
        if (!res.ok && res.error) {
          sendPacket(ws, {
            type: 'error_notice',
            message: res.error,
          });
          emitPrivateRoomReady(room, nowMs);
        }
        return;
      }

      if (rawType === 'CANCEL_SQUAD_QUEUE' || rawType === 'cancel_squad_queue') {
        const room =
          (client.roomCode ? rooms.get(client.roomCode) : undefined) ??
          roomByUserUid.get(client.uid);
        if (room && room.phase === 'WAITING_PRIVATE' && room.isQueuing) {
          room.isQueuing = false;
          room.queuedAtMs = 0;
          room.lastActivityAtMs = nowMs;
          syncRoomBucketIndex(room);
          emitPrivateRoomReady(room, nowMs);
        }
        dequeueClient(client);
        return;
      }

      if (rawType === 'GET_SQUAD_ROOM_STATE' || rawType === 'get_squad_room_state') {
        const room =
          (client.roomCode ? rooms.get(client.roomCode) : undefined) ??
          roomByUserUid.get(client.uid);
        if (room && room.phase === 'WAITING_PRIVATE') {
          emitPrivateRoomReady(room, nowMs);
        }
        return;
      }

      if (rawType === 'ROOM_VOTE_SHIP' || rawType === 'room_vote_ship') {
        const requestedCode =
          typeof rawObj.roomCode === 'string' ? rawObj.roomCode.trim().toUpperCase() : '';
        const room =
          (requestedCode ? rooms.get(requestedCode) : undefined) ??
          (client.roomCode ? rooms.get(client.roomCode) : undefined) ??
          roomByUserUid.get(client.uid);
        if (!room) {
          sendPacket(ws, {
            type: 'error_notice',
            message: 'Bạn hiện chưa ở trong phòng chờ hoặc chọn tướng nào.',
          });
          return;
        }
        try {
          voteShipInRoom(room, client.uid, String(rawObj.shipId ?? ''), nowMs);
        } catch (err) {
          sendPacket(ws, {
            type: 'error_notice',
            message: err instanceof Error ? err.message : 'Không thể bầu chọn Chiến Hạm.',
          });
        }
        return;
      }

      if (rawType === 'ROOM_SHIP_CHAT' || rawType === 'room_ship_chat') {
        const requestedCode =
          typeof rawObj.roomCode === 'string' ? rawObj.roomCode.trim().toUpperCase() : '';
        const room =
          (requestedCode ? rooms.get(requestedCode) : undefined) ??
          (client.roomCode ? rooms.get(client.roomCode) : undefined) ??
          roomByUserUid.get(client.uid);
        if (!room) {
          sendPacket(ws, {
            type: 'error_notice',
            message: 'Bạn hiện chưa ở trong phòng chờ hoặc chọn tướng nào.',
          });
          return;
        }
        try {
          const suggested =
            typeof rawObj.suggestedShipId === 'string' ? rawObj.suggestedShipId : null;
          appendShipChatInRoom(room, client.uid, String(rawObj.text ?? ''), suggested, nowMs);
        } catch (err) {
          sendPacket(ws, {
            type: 'error_notice',
            message: err instanceof Error ? err.message : 'Không thể gửi tin nhắn thảo luận thuyền.',
          });
        }
        return;
      }

      if (rawType === 'room_lock_ship' || rawType === 'ROOM_LOCK_SHIP') {
        const requestedCode =
          typeof rawObj.roomCode === 'string' ? rawObj.roomCode.trim().toUpperCase() : '';
        const room =
          (requestedCode ? rooms.get(requestedCode) : undefined) ??
          (client.roomCode ? rooms.get(client.roomCode) : undefined) ??
          roomByUserUid.get(client.uid);
        if (!room) {
          sendPacket(ws, {
            type: 'error_notice',
            message: 'Bạn hiện chưa ở trong phòng chọn Chiến Hạm nào.',
          });
          return;
        }
        try {
          const shipId = typeof rawObj.shipId === 'string' ? rawObj.shipId : undefined;
          lockShipInRoom(room, client.uid, shipId, nowMs);
        } catch (err) {
          sendPacket(ws, {
            type: 'error_notice',
            message: err instanceof Error ? err.message : 'Không thể khóa Chiến Hạm.',
          });
        }
        return;
      }

      if (
        rawType === 'room_leave' ||
        rawType === 'LEAVE_SQUAD_ROOM' ||
        rawType === 'squad_room_leave'
      ) {
        if (!leaveRunningMatch(client, nowMs)) removeUserFromWaitingRoom(client.uid, client);
        dequeueClient(client);
        return;
      }
      if (rawType === 'match_return') {
        dequeueClient(client);
        if (!returnToRoom(client, client.uid, nowMs)) sendPacket(ws, { type: 'match_over' });
        return;
      }

      const msg = rawObj as unknown as ClientWsPacket;

      if (msg.type === 'queue_join') {
        if (client.roomCode) {
          removeClientFromWaitingRoom(client);
          client.roomCode = null;
        }
        const safeMode: OnlineQueueMode = normalizeOnlineQueueMode(msg.mode);
        if (safeMode === 'RANKED_3V3') {
          const lockUntil = ranked3v3LockUntilByUid.get(client.uid) ?? 0;
          if (lockUntil > nowMs) {
            const queueLockRemainingSec = Math.max(1, Math.ceil((lockUntil - nowMs) / 1000));
            sendPacket(ws, {
              type: 'error_notice',
              message: `Bạn đang bị khóa hàng chờ 5v5 MOBA (${queueLockRemainingSec}s) do không xác nhận trận trước đó.`,
            });
            sendPacket(ws, {
              type: 'queue_status',
              mode: 'RANKED_3V3',
              elapsedSec: 0,
              foundCount: 0,
              requiredCount: 10,
              queueLockRemainingSec,
            });
            return;
          }
        }
        client.fighterId = VALID_FIGHTER_ID_SET.has(msg.fighterId) ? msg.fighterId : 'luffy';
        client.squadIds =
          safeMode === 'RANKED_1V1'
            ? normalizeUniqueSquadIds(msg.squadIds, client.fighterId)
            : parseSquadIds(msg.squadIds, client.fighterId);
        if (safeMode === 'RANKED_1V1') {
          client.fighterId = client.squadIds[0];
        }
        client.skinId = msg.skinId || 'skin_default';
        client.autoFillBots = Boolean(msg.autoFillBots);

        if (client.autoFillBots && safeMode !== 'RANKED_3V3') {
          let hasOtherQueuedHuman = false;
          for (const other of queuesByMode[safeMode]) {
            if (
              other !== client &&
              other.uid &&
              !other.roomCode &&
              other.ws.readyState === WebSocket.OPEN
            ) {
              hasOtherQueuedHuman = true;
              break;
            }
          }
          if (!hasOtherQueuedHuman) {
            const p1 = createHumanParticipant(client, 1, 1);
            if (p1) {
              const roster: RoomParticipant[] = [p1];
              const blueprint = getModeSlotBlueprint(safeMode);
              for (let bIdx = 0; bIdx < blueprint.length; bIdx++) {
                const slotMeta = blueprint[bIdx];
                if (slotMeta.slot === 1) continue;
                const teamUsed =
                  safeMode === 'RANKED_1V1_TEAM_RELAY'
                    ? new Set(
                        roster.filter((r) => r.team === slotMeta.team).map((r) => r.fighterId)
                      )
                    : undefined;
                roster.push(
                  createSmartBotParticipant(
                    slotMeta.slot,
                    slotMeta.team,
                    p1.profile.bountyElo,
                    teamUsed
                  )
                );
              }
              startDraftRoom(safeMode, roster, undefined, true);
              return;
            }
          }
        }

        enqueueClient(client, safeMode, nowMs);
        if (safeMode === 'RANKED_3V3') {
          sendPacket(ws, {
            type: 'queue_status',
            mode: 'RANKED_3V3',
            elapsedSec: 0,
            foundCount: 1,
            requiredCount: 10,
          });
        } else {
          sendPacket(ws, {
            type: 'queue_status',
            mode: safeMode,
            elapsedSec: 0,
            estimatedBotBackfillSec: RANKED_FAIR_PLAY_CAPS.botBackfillSeconds,
          });
        }
        return;
      }

      if (msg.type === 'queue_cancel') {
        dequeueClient(client);
        const room =
          (client.roomCode ? rooms.get(client.roomCode) : undefined) ??
          roomByUserUid.get(client.uid);
        if (room && room.phase === 'WAITING_PRIVATE' && room.isQueuing) {
          room.isQueuing = false;
          room.queuedAtMs = 0;
          syncRoomBucketIndex(room);
          emitPrivateRoomReady(room, nowMs);
        }
        return;
      }

      if (msg.type === 'match_ready_check') {
        const rc =
          (typeof msg.checkId === 'string' && msg.checkId
            ? pendingReadyChecks.get(msg.checkId)
            : undefined) ?? readyCheckByUid.get(client.uid);
        if (!rc) return;
        if (!rc.roster.some((m) => m.uid === client.uid)) return;
        if (msg.accept) {
          rc.acceptedUids.add(client.uid);
          if (rc.acceptedUids.size >= 10) {
            launchMobaDraftFromReadyCheck(rc, nowMs);
          } else {
            emitReadyCheckState(rc, 'PENDING', undefined, nowMs);
          }
        } else {
          cancelReadyCheck(
            rc,
            [client.uid],
            'Người chơi từ chối trận — khóa hàng chờ 2 phút.',
            nowMs
          );
        }
        return;
      }

      if (msg.type === 'draft_setup' && client.roomCode) {
        const room = rooms.get(client.roomCode);
        if (!room || room.phase !== 'DRAFT' || room.mode !== 'RANKED_3V3') return;
        const p = getParticipantByUid(room, client.uid);
        const user = liveOpsStore.getSnapshot().users[client.uid];
        if (!p || !user) return;
        let changed = false;
        if (isDraftLane(msg.lane) && msg.lane !== p.draftLane) {
          // First come, first served among people; a bot simply moves over.
          const mate = room.participants.find((o) => o !== p && o.team === p.team && !o.isBot && o.draftLane === msg.lane);
          if (mate) {
            sendPacket(ws, { type: 'error_notice', message: `${mate.profile.username} đã nhận đường này, hãy chọn đường khác.` });
          } else {
            p.draftLane = msg.lane;
            changed = true;
          }
        } else if (msg.lane === null && p.draftLane) {
          p.draftLane = undefined;
          changed = true;
        }
        if (typeof msg.spellId === 'string' && Object.hasOwn(MOBA_SUMMONER_SPELL_MAP, msg.spellId) && msg.spellId !== p.draftSpellId) {
          p.draftSpellId = msg.spellId;
          changed = true;
        }
        if (msg.petId !== undefined) {
          const pet = msg.petId === null ? null : user.ownedPets.find((id) => id === msg.petId);
          if (pet !== undefined && pet !== (p.draftPetId ?? null)) {
            p.draftPetId = pet;
            changed = true;
          }
        }
        if (changed) {
          room.lastActivityAtMs = nowMs;
          emitDraftState(room, false);
        }
        return;
      }

      if ((msg.type === 'draft_rps' || msg.type === 'draft_map_pick') && client.roomCode) {
        const room = rooms.get(client.roomCode);
        const duel = room?.mapDuel;
        if (!room || !duel || room.phase !== 'DRAFT') return;
        const team = getParticipantByUid(room, client.uid)?.team;
        if (!team || duel.captainUid[team] !== client.uid) {
          sendPacket(ws, { type: 'error_notice', message: 'Chỉ đội trưởng mới được ra quyết định này.' });
          return;
        }
        if (msg.type === 'draft_rps') {
          if (isRpsThrow(msg.hand)) submitMapThrow(room, team, msg.hand, nowMs);
        } else if (duel.winner === team && isMobaMapThemeId(msg.mapTheme)) {
          submitMapPick(room, msg.mapTheme, nowMs);
        }
        return;
      }

      if (msg.type === 'draft_ban' && client.roomCode) {
        const room = rooms.get(client.roomCode);
        if (
          !room ||
          room.phase !== 'DRAFT' ||
          room.mode !== 'RANKED_3V3' ||
          room.draftStage !== 'BAN_PICK'
        ) {
          return;
        }
        const p = getParticipantByUid(room, client.uid);
        const user = liveOpsStore.getSnapshot().users[client.uid];
        if (!p || !user) return;
        const turnIdx = room.draftTurnIndex ?? 0;
        const turn = MOBA_DRAFT_TURNS[turnIdx];
        if (!turn || turn.phase !== 'BAN' || !turn.slots.includes(p.slot)) {
          sendPacket(ws, {
            type: 'error_notice',
            message: 'Hiện chưa phải lượt Cấm tướng của bạn.',
          });
          return;
        }
        if (!VALID_FIGHTER_ID_SET.has(msg.fighterId)) {
          return;
        }
        room.bannedFighterIds ??= [];
        room.banHistory ??= [];
        if (room.bannedFighterIds.includes(msg.fighterId)) {
          sendPacket(ws, {
            type: 'error_notice',
            message: 'Tướng này đã bị Cấm trước đó.',
          });
          return;
        }
        if (room.banHistory.some((b) => b.slot === p.slot)) {
          return;
        }
        room.bannedFighterIds.push(msg.fighterId);
        room.banHistory.push({
          slot: p.slot,
          team: turn.team,
          fighterId: msg.fighterId,
        });
        room.lastActivityAtMs = nowMs;
        advanceMobaDraftTurn(room, nowMs);
        return;
      }

      if (msg.type === 'draft_select' && client.roomCode) {
        const room = rooms.get(client.roomCode);
        if (!room || room.phase !== 'DRAFT') return;
        const p = getParticipantByUid(room, client.uid);
        const user = liveOpsStore.getSnapshot().users[client.uid];
        if (!p || !user) return;

        if (room.mode === 'RANKED_3V3' && room.draftStage === 'BAN_PICK') {
          const turnIdx = room.draftTurnIndex ?? 0;
          const turn = MOBA_DRAFT_TURNS[turnIdx];
          const acting = Boolean(turn && turn.phase === 'PICK' && turn.slots.includes(p.slot));
          // Before the own turn a hero can only be lined up: the team sees the wish, nothing is taken yet.
          if (!turn || (!acting && msg.locked)) {
            sendPacket(ws, {
              type: 'error_notice',
              message: 'Hiện chưa phải lượt Chọn tướng của bạn.',
            });
            return;
          }
          if (p.draftLocked) return;

          room.lastActivityAtMs = nowMs;
          room.bannedFighterIds ??= [];
          const sameTeamLocked = room.participants
            .filter(
              (other) => other.team === p.team && other.slot !== p.slot && other.draftLocked
            )
            .map((other) => other.fighterId);

          let changed = false;
          if (
            VALID_FIGHTER_ID_SET.has(msg.fighterId) &&
            isFighterPlayableByUser(user, msg.fighterId)
          ) {
            if (
              !canPickFighterInMobaDraft(msg.fighterId, room.bannedFighterIds, sameTeamLocked)
            ) {
              sendPacket(ws, {
                type: 'error_notice',
                message: 'Tướng này đã bị Cấm hoặc đã có đồng đội chọn!',
              });
              return;
            }
            if (p.fighterId !== msg.fighterId) {
              p.fighterId = msg.fighterId;
              p.actor.fighterId = msg.fighterId;
              changed = true;
            }
            if (
              p.squadIds[0] !== msg.fighterId ||
              p.squadIds[1] !== msg.fighterId ||
              p.squadIds[2] !== msg.fighterId
            ) {
              p.squadIds = [msg.fighterId, msg.fighterId, msg.fighterId];
              changed = true;
            }
          }
          if (msg.skinId && user.ownedSkins.includes(msg.skinId) && p.skinId !== msg.skinId) {
            p.skinId = msg.skinId;
            p.actor.skinId = msg.skinId;
            changed = true;
          }
          if (msg.locked) {
            if (!canPickFighterInMobaDraft(p.fighterId, room.bannedFighterIds, sameTeamLocked)) {
              sendPacket(ws, {
                type: 'error_notice',
                message:
                  'Tướng hiện tại không hợp lệ (đã bị Cấm hoặc trùng đồng đội) — hãy chọn tướng khác!',
              });
              return;
            }
            p.squadIds = [p.fighterId, p.fighterId, p.fighterId];
            p.draftLocked = true;
            changed = true;
            const personLeft = room.participants.some(
              (other) => turn.slots.includes(other.slot) && !other.isBot && !other.draftLocked
            );
            if (!personLeft) lockBotPicks(room, turn);
          }

          if (!changed) return;

          const allTurnLocked = turn.slots.every((slotNum) => {
            const sp = room.participants.find((part) => part.slot === slotNum);
            return Boolean(sp?.draftLocked);
          });
          if (allTurnLocked) {
            advanceMobaDraftTurn(room, nowMs);
          } else {
            emitDraftState(room, false);
          }
          return;
        }

        if (room.draftStage !== 'HERO_PICK') return;

        room.lastActivityAtMs = nowMs;
        let changed = false;

        if (room.mode === 'RANKED_1V1_TEAM_RELAY') {
          const requestedFighter = VALID_FIGHTER_ID_SET.has(msg.fighterId)
            ? msg.fighterId
            : p.fighterId;
          const duplicateTeammate = room.participants.find(
            (other) =>
              other.team === p.team &&
              other.slot !== p.slot &&
              other.fighterId === requestedFighter
          );
          if (duplicateTeammate) {
            sendPacket(ws, {
              type: 'error_notice',
              message: `Tướng này đã được đồng đội (${duplicateTeammate.profile.username}) chọn. Vui lòng chọn tướng khác!`,
            });
            return;
          }
        }

        if (
          VALID_FIGHTER_ID_SET.has(msg.fighterId) &&
          isFighterPlayableByUser(user, msg.fighterId) &&
          p.fighterId !== msg.fighterId
        ) {
          p.fighterId = msg.fighterId;
          p.actor.fighterId = msg.fighterId;
          if (room.mode === 'RANKED_1V1_TEAM_RELAY') {
            p.squadIds = [msg.fighterId, msg.fighterId, msg.fighterId];
          }
          changed = true;
        }
        if (msg.squadIds && msg.squadIds.length === 3) {
          const nextSquad =
            room.mode === 'RANKED_1V1'
              ? normalizeUniqueSquadIds(msg.squadIds, p.fighterId)
              : room.mode === 'RANKED_1V1_TEAM_RELAY'
                ? ([p.fighterId, p.fighterId, p.fighterId] as [FighterId, FighterId, FighterId])
                : msg.squadIds;
          if (
            p.squadIds[0] !== nextSquad[0] ||
            p.squadIds[1] !== nextSquad[1] ||
            p.squadIds[2] !== nextSquad[2]
          ) {
            p.squadIds = nextSquad;
            if (room.mode === 'RANKED_1V1') {
              p.fighterId = nextSquad[0];
              p.actor.fighterId = nextSquad[0];
            }
            changed = true;
          }
        } else if (room.mode === 'RANKED_1V1') {
          const normalized = normalizeUniqueSquadIds(
            [p.fighterId, p.squadIds[1], p.squadIds[2]],
            p.fighterId
          );
          if (
            p.squadIds[0] !== normalized[0] ||
            p.squadIds[1] !== normalized[1] ||
            p.squadIds[2] !== normalized[2]
          ) {
            p.squadIds = normalized;
            p.fighterId = normalized[0];
            p.actor.fighterId = normalized[0];
            changed = true;
          }
        }
        if (msg.skinId && user.ownedSkins.includes(msg.skinId) && p.skinId !== msg.skinId) {
          p.skinId = msg.skinId;
          p.actor.skinId = msg.skinId;
          changed = true;
        }
        if (msg.stageId && VALID_STAGE_SET.has(msg.stageId) && room.stageId !== msg.stageId) {
          room.stageId = msg.stageId;
          changed = true;
        }
        const nextLocked = Boolean(msg.locked);
        if (nextLocked && room.mode === 'RANKED_1V1_TEAM_RELAY') {
          const conflict = room.participants.find(
            (other) =>
              other.team === p.team &&
              other.slot !== p.slot &&
              other.fighterId === p.fighterId
          );
          if (conflict) {
            sendPacket(ws, {
              type: 'error_notice',
              message: `Tướng hiện tại trùng với đồng đội (${conflict.profile.username}) — hãy đổi tướng trước khi khóa!`,
            });
            return;
          }
        }
        if (p.draftLocked !== nextLocked) {
          p.draftLocked = nextLocked;
          changed = true;
        }

        if (!changed) return;

        let allLocked = true;
        for (let i = 0; i < room.participants.length; i++) {
          if (!room.participants[i].draftLocked) {
            allLocked = false;
            break;
          }
        }
        if (allLocked) {
          transitionDraftToShipPhase(room, nowMs);
        } else {
          emitDraftState(room, false);
        }
        return;
      }

      if (msg.type === 'moba_chat') {
        const room = client.activeRoom ?? (client.roomCode ? rooms.get(client.roomCode) : undefined);
        if (!room || room.phase !== 'ACTIVE' || !room.mobaSim) return;
        const p = client.activeParticipant ?? getParticipantByUid(room, client.uid);
        const text = cleanChatText(msg.text, 100);
        if (!p || !text) return;
        // Six lines in ten seconds is plenty; the rest is dropped without a word.
        const sent = (p.chatTimesMs = (p.chatTimesMs ?? []).filter((t) => nowMs - t < 10_000));
        if (sent.length >= 6) return;
        sent.push(nowMs);
        room.lastActivityAtMs = nowMs;
        const said: MobaChatMessage = { id: nextEphemeralId('mc'), senderUid: p.uid, senderName: p.profile.username, team: p.team, text, createdAtMs: nowMs };
        broadcastRawToTeam(room, p.team, JSON.stringify({ type: 'moba_chat', message: said } satisfies ServerWsPacket), false);
        botChatter.answer(botChatOf(room, p.team, nowMs), botTalkers(room, p.team), text, nowMs);
        return;
      }

      if (msg.type === 'moba_ping') {
        const room =
          client.activeRoom ?? (client.roomCode ? rooms.get(client.roomCode) : undefined);
        if (!room || room.phase !== 'ACTIVE' || !room.mobaSim) return;
        const p = client.activeParticipant ?? getParticipantByUid(room, client.uid);
        if (!p) return;
        const validPing =
          msg.pingType === 'attack' ||
          msg.pingType === 'retreat' ||
          msg.pingType === 'gather' ||
          msg.pingType === 'danger'
            ? msg.pingType
            : 'gather';
        const rawX = Number(msg.x) || 0;
        const rawZ = Number(msg.z) || 0;
        const pingPkt: Extract<ServerWsPacket, { type: 'moba_ping' }> = {
          type: 'moba_ping',
          senderUid: p.uid,
          senderName: p.profile.username,
          team: p.team,
          pingType: validPing,
          x: round2(rawX < -118 ? -118 : rawX > 118 ? 118 : rawX),
          z: round2(rawZ < -118 ? -118 : rawZ > 118 ? 118 : rawZ),
          createdAtMs: nowMs,
        };
        broadcastRawToTeam(room, p.team, JSON.stringify(pingPkt), false, undefined, false);
        botChatter.ping(botChatOf(room, p.team, nowMs), botTalkers(room, p.team), validPing, nowMs);
        return;
      }

      if (msg.type === 'moba_recall') {
        const room =
          client.activeRoom ?? (client.roomCode ? rooms.get(client.roomCode) : undefined);
        if (!room || room.phase !== 'ACTIVE' || !room.mobaSim) return;
        room.lastActivityAtMs = nowMs;
        room.mobaSim.requestRecall(client.uid, Boolean(msg.cancel));
        return;
      }

      if (msg.type === 'moba_form_style') {
        const room =
          client.activeRoom ?? (client.roomCode ? rooms.get(client.roomCode) : undefined);
        if (room?.phase === 'ACTIVE') room.mobaSim?.setFormStyle(client.uid, msg.subMode);
        return;
      }

      if (msg.type === 'moba_awaken_unlock') {
        const room =
          client.activeRoom ?? (client.roomCode ? rooms.get(client.roomCode) : undefined);
        if (!room || room.phase !== 'ACTIVE' || !room.mobaSim) return;
        const p = client.activeParticipant ?? getParticipantByUid(room, client.uid);
        if (!p) return;
        room.lastActivityAtMs = nowMs;
        if (room.mobaSim.tryEarlyAwakenUnlock(client.uid).ok) {
          sendPacket(ws, room.mobaSim.buildTeamSnapshot(p.team, false, nowMs));
        }
        return;
      }

      if (msg.type === 'moba_shop_buy') {
        const room =
          client.activeRoom ?? (client.roomCode ? rooms.get(client.roomCode) : undefined);
        if (!room || room.phase !== 'ACTIVE' || !room.mobaSim) return;
        const p = client.activeParticipant ?? getParticipantByUid(room, client.uid);
        if (!p) return;
        room.lastActivityAtMs = nowMs;
        const sellIdx =
          typeof msg.sellSlotIndex === 'number' && Number.isFinite(msg.sellSlotIndex)
            ? Math.trunc(msg.sellSlotIndex)
            : undefined;
        const res = room.mobaSim.handleShopBuy(client.uid, String(msg.itemId ?? ''), sellIdx);
        if (!res.ok && res.error) {
          sendPacket(ws, { type: 'error_notice', message: res.error });
          return;
        }
        sendPacket(ws, room.mobaSim.buildTeamSnapshot(p.team, false, nowMs));
        return;
      }

      if (msg.type === 'moba_surrender_vote') {
        const room =
          client.activeRoom ?? (client.roomCode ? rooms.get(client.roomCode) : undefined);
        if (!room || room.phase !== 'ACTIVE' || !room.mobaSim) return;
        const p = client.activeParticipant ?? getParticipantByUid(room, client.uid);
        if (!p) return;
        const vote = msg.vote === 'no' ? 'no' : 'yes';
        room.lastActivityAtMs = nowMs;
        const res = room.mobaSim.handleSurrenderVote(client.uid, vote, nowMs);
        if (!res.ok && res.error) {
          sendPacket(ws, { type: 'error_notice', message: res.error });
          return;
        }
        const sv = room.mobaSim.surrenderByTeam[p.team];
        if (sv) {
          const votePkt: Extract<ServerWsPacket, { type: 'moba_surrender_vote' }> = {
            type: 'moba_surrender_vote',
            state: sv,
          };
          broadcastRawToTeam(room, p.team, JSON.stringify(votePkt), false, undefined, false);
        }
        if (room.mobaSim.winningTeam !== null) {
          const mobaEvents = room.mobaSim.drainEvents();
          for (let ei = 0; ei < mobaEvents.length; ei++) {
            broadcastToRoom(room, { type: 'moba_event', event: mobaEvents[ei] }, false);
          }
          void concludeRoomMatch(room, room.mobaSim.winningTeam);
        }
        return;
      }

      if(msg.type==='moba_step'){
        const room=client.activeRoom ?? (client.roomCode?rooms.get(client.roomCode):undefined);
        if(!room || room.phase!=='ACTIVE' || !Number.isFinite(msg.x) || !Number.isFinite(msg.z))return;
        const p=client.activeParticipant ?? getParticipantByUid(room,client.uid);
        if(!p)return;
        if(room.mobaSim){
          if(room.mobaSim.castStep(p.uid,msg.x,msg.z,nowMs))
            sendPacket(ws,room.mobaSim.buildTeamSnapshot(p.team,false,nowMs));
          return;
        }
        if(room.relayState?.mode==='RANKED_1V1_TEAM_RELAY' &&
          getActiveRelaySlot(room.relayState,p.team)!==p.slot)return;
        pressDuel(room,p,{x:msg.x,z:msg.z},nowMs);
        return;
      }

      if (msg.type === 'moba_cast_ultimate') {
        const room=client.activeRoom ?? (client.roomCode ? rooms.get(client.roomCode) : undefined);
        if (!room || room.phase!=='ACTIVE' || !room.mobaSim || room.mobaSim.getHero(client.uid)?.ultimate) return;
        const p=client.activeParticipant ?? getParticipantByUid(room,client.uid);
        if (!p || !Number.isFinite(msg.x) || !Number.isFinite(msg.z)) return;
        // The existing combat input carries the live rage bar. No cost, damage,
        // fighter ID, radius or victim list is taken from the cast request.
        room.mobaSim.syncHeroRage(client.uid,p.actor.rage);
        if (!room.mobaSim.castUltimate(client.uid,msg.x,msg.z,nowMs)) {
          sendPacket(ws,{type:'error_notice',message:'R · Ngoài tầm, chưa đủ nộ hoặc đang bị khống chế.'});
          return;
        }
        room.lastActivityAtMs=nowMs;
        p.actor.rage=room.mobaSim.getHero(client.uid)!.rage;
        sendPacket(ws,room.mobaSim.buildTeamSnapshot(p.team,false,nowMs));
        return;
      }

      if (msg.type === 'moba_union') {
        const room=client.activeRoom ?? (client.roomCode ? rooms.get(client.roomCode) : undefined);
        if (!room?.mobaSim || room.phase!=='ACTIVE') return;
        const p=client.activeParticipant ?? getParticipantByUid(room,client.uid);
        if (!p) return;
        room.mobaSim.noteHeroRage(client.uid,p.actor.rage,nowMs);
        const aimed=Number.isFinite(msg.x) && Number.isFinite(msg.z);
        if (!(aimed ? room.mobaSim.aimUnion(client.uid,msg.x!,msg.z!,nowMs) : room.mobaSim.callUnion(client.uid,nowMs))) {
          if (!aimed) sendPacket(ws,{type:'error_notice',message:'Hợp kích · Chưa đủ nộ, đang hồi hoặc đang bị khống chế.'});
          return;
        }
        room.lastActivityAtMs=nowMs;
        sendPacket(ws,room.mobaSim.buildTeamSnapshot(p.team,false,nowMs));
        return;
      }

      if (msg.type === 'moba_steer') {
        const room=client.activeRoom ?? (client.roomCode ? rooms.get(client.roomCode) : undefined);
        if (room?.phase==='ACTIVE') room.mobaSim?.steerUltimate(client.uid,msg.x,msg.z);
        return;
      }

      if (msg.type === 'moba_breath' || msg.type === 'moba_sky_rain') {
        const room = client.activeRoom ?? (client.roomCode ? rooms.get(client.roomCode) : undefined);
        if (!room?.mobaSim || room.phase !== 'ACTIVE') return;
        const accepted = msg.type === 'moba_breath'
          ? room.mobaSim.castBreath(client.uid, msg.slot, msg.yaw, nowMs)
          : room.mobaSim.castRain(client.uid, msg.x, msg.z, msg.light, nowMs);
        if (accepted) {
          room.lastActivityAtMs = nowMs;
          const lines = room.mobaSim.takeFeed(client.uid);
          if (lines) sendPacket(ws, { type: 'moba_feed', lines }, true);
        }
        return;
      }

      if (msg.type === 'moba_attack_entity') {
        const room =
          client.activeRoom ?? (client.roomCode ? rooms.get(client.roomCode) : undefined);
        if (!room || room.phase !== 'ACTIVE' || !room.mobaSim) return;
        if (
          msg.targetKind !== 'hero' &&
          msg.targetKind !== 'minion' &&
          msg.targetKind !== 'tower' &&
          msg.targetKind !== 'monster'
        ) {
          return;
        }
        const targetId = typeof msg.targetId === 'string' ? msg.targetId.slice(0, 64) : '';
        if (!targetId) return;
        room.lastActivityAtMs = nowMs;
        const moveName = String(msg.moveName || 'attack').slice(0, 48);
        const chain = mouseSkillByName.get(moveName);
        const link = energyLink(msg.skillSlot);
        if (chain) {
          const owned = client.activeParticipant?.matchSkills ?? liveOpsStore.getSnapshot().users[client.uid]?.ownedCustomSkills;
          if (chain.route.mixedId ? !ownsMixed(chain.id, owned) : !owned?.includes(chain.id)) return;
        }
        room.mobaSim.handleAttackEntity(
          client.uid,
          msg.targetKind,
          targetId,
          chain ? Math.round(chain.damage / chain.hits) : link?.damage ?? (Number(msg.damage) || 0),
          moveName,
          nowMs,
          typeof msg.skillSlot === 'string' ? msg.skillSlot.slice(0, 32) : undefined
        );
        // Instant feedback: do not wait for the next snapshot to show the hit result.
        const hitAck = room.mobaSim.takeHitAck();
        const feed = room.mobaSim.takeFeed(client.uid);
        if (hitAck) {
          sendPacket(
            ws,
            {
              type: 'moba_hit_ack',
              ...hitAck,
              serverTick: room.mobaSim.serverTick,
              serverTimeMs: nowMs,
              ...(feed ? { feed } : {}),
            },
            true
          );
        } else if (feed) {
          sendPacket(ws, { type: 'moba_feed', lines: feed }, true);
        }
        return;
      }

      if (msg.type === 'moba_net_caps') {
        const wantDelta = msg.delta === true;
        const wantV2 = wantDelta && typeof msg.v === 'number' && msg.v >= 2;
        if (client.mobaDelta !== wantDelta || client.mobaDeltaV2 !== wantV2) {
          client.mobaDelta = wantDelta;
          client.mobaDeltaV2 = wantV2;
          client.mobaNeedsFull = wantDelta; // first delta-stream packet must be a full snapshot
        }
        return;
      }

      if (msg.type === 'moba_select_summoner') {
        const room =
          client.activeRoom ?? (client.roomCode ? rooms.get(client.roomCode) : undefined);
        if (!room || room.phase !== 'ACTIVE' || !room.mobaSim) return;
        const p = client.activeParticipant ?? getParticipantByUid(room, client.uid);
        if (!p) return;
        room.lastActivityAtMs = nowMs;
        const res = room.mobaSim.selectSummonerSpell(
          client.uid,
          msg.spellId as MobaSummonerSpellId
        );
        if (!res.ok && res.error) {
          sendPacket(ws, { type: 'error_notice', message: res.error });
          return;
        }
        sendPacket(ws, room.mobaSim.buildTeamSnapshot(p.team, false, nowMs));
        return;
      }

      if (msg.type === 'moba_recast') {
        const room =
          client.activeRoom ?? (client.roomCode ? rooms.get(client.roomCode) : undefined);
        if (!room || room.phase !== 'ACTIVE' || !room.mobaSim) return;
        if (!(client.activeParticipant ?? getParticipantByUid(room, client.uid))) return;
        room.lastActivityAtMs = nowMs;
        if ((msg.band !== 'Q' && msg.band !== 'E') || !Number.isInteger(msg.step) || !Number.isFinite(msg.x) || !Number.isFinite(msg.z)) return;
        room.mobaSim.useRecast(client.uid, msg.band, msg.step, Number(msg.x), Number(msg.z), nowMs);
        for (const event of room.mobaSim.drainEvents()) broadcastToRoom(room, { type: 'moba_event', event }, false);
        return;
      }

      if (msg.type === 'moba_cast_summoner') {
        const room =
          client.activeRoom ?? (client.roomCode ? rooms.get(client.roomCode) : undefined);
        if (!room || room.phase !== 'ACTIVE' || !room.mobaSim) return;
        const p = client.activeParticipant ?? getParticipantByUid(room, client.uid);
        if (!p) return;
        room.lastActivityAtMs = nowMs;
        const res = room.mobaSim.castSummonerSpell(
          client.uid,
          typeof msg.dirX === 'number' ? msg.dirX : undefined,
          typeof msg.dirZ === 'number' ? msg.dirZ : undefined,
          nowMs,
          Number.isFinite(msg.aimX) && Number.isFinite(msg.aimZ) ? { x: Number(msg.aimX), z: Number(msg.aimZ) } : undefined
        );
        if (!res.ok && res.error) {
          sendPacket(ws, { type: 'error_notice', message: res.error });
          return;
        }
        const hero = room.mobaSim.getHero(client.uid);
        if (hero) {
          p.actor.x = hero.x;
          p.actor.z = hero.z;
          p.actor.hp = hero.hp;
        }
        const mobaEvents = room.mobaSim.drainEvents();
        for (let ei = 0; ei < mobaEvents.length; ei++) {
          broadcastToRoom(room, { type: 'moba_event', event: mobaEvents[ei] }, false);
        }
        sendMobaTeamSnapshots(room, false, nowMs);
        if (room.mobaSim.winningTeam !== null) {
          void concludeRoomMatch(room, room.mobaSim.winningTeam);
        }
        return;
      }

      if (msg.type === 'relay_tag_request') {
        const room =
          client.activeRoom ?? (client.roomCode ? rooms.get(client.roomCode) : undefined);
        if (
          !room ||
          room.phase !== 'ACTIVE' ||
          !room.relayState ||
          room.mode !== 'RANKED_1V1_TEAM_RELAY'
        ) {
          return;
        }
        const p = client.activeParticipant ?? getParticipantByUid(room, client.uid);
        if (!p) return;
        const relay = room.relayState;
        const member = relay.members.find((m) => m.uid === p.uid);
        if (!member || !member.alive) {
          sendPacket(ws, {
            type: 'error_notice',
            message: 'Tướng của bạn đã bị hạ gục, không thể xin lên sân.',
          });
          return;
        }
        const activeSlot = getActiveRelaySlot(relay, p.team);
        if (p.slot === activeSlot) {
          return;
        }
        const cdUntil = room.relaySwapCooldownUntilMs?.[p.team] ?? 0;
        if (cdUntil > nowMs) {
          const remain = Math.max(1, Math.ceil((cdUntil - nowMs) / 1000));
          sendPacket(ws, {
            type: 'error_notice',
            message: `Đang hồi chiêu luân phiên (${remain}s).`,
          });
          return;
        }
        relay.pendingTagRequestsByTeam ??= { 1: [], 2: [] };
        const reqList = relay.pendingTagRequestsByTeam[p.team].filter(
          (r) => r.expiresAtMs > nowMs
        );
        const existingIdx = reqList.findIndex((r) => r.requesterUid === p.uid);
        const nextReq = {
          requesterUid: p.uid,
          requesterSlot: p.slot,
          requesterName: p.profile.username,
          requesterFighterId: p.fighterId,
          expiresAtMs: nowMs + 6_000,
        };
        if (existingIdx >= 0) {
          reqList[existingIdx] = nextReq;
        } else if (reqList.length < 2) {
          reqList.push(nextReq);
        } else {
          reqList[1] = nextReq;
        }

        room.lastActivityAtMs = nowMs;
        relay.pendingTagRequestsByTeam[p.team] = reqList;
        relay.pendingTagByTeam[p.team] = reqList[0] ?? null;
        broadcastRelayState(room, nowMs);

        const activeMember = relay.members.find(
          (m) => m.team === p.team && m.slot === activeSlot
        );
        if (activeMember?.isBot) {
          room.relayBotAcceptAtMs ??= { 1: 0, 2: 0 };
          room.relayBotAcceptAtMs[p.team] = nowMs + 350;
        }
        return;
      }

      if (msg.type === 'relay_tag_accept') {
        const room =
          client.activeRoom ?? (client.roomCode ? rooms.get(client.roomCode) : undefined);
        if (
          !room ||
          room.phase !== 'ACTIVE' ||
          !room.relayState ||
          room.mode !== 'RANKED_1V1_TEAM_RELAY'
        ) {
          return;
        }
        const p = client.activeParticipant ?? getParticipantByUid(room, client.uid);
        if (!p) return;
        const relay = room.relayState;
        const activeSlot = getActiveRelaySlot(relay, p.team);
        if (p.slot !== activeSlot) return;
        relay.pendingTagRequestsByTeam ??= { 1: [], 2: [] };
        const validList = relay.pendingTagRequestsByTeam[p.team].filter(
          (r) => r.expiresAtMs > nowMs
        );
        relay.pendingTagRequestsByTeam[p.team] = validList;
        relay.pendingTagByTeam[p.team] = validList[0] ?? null;
        const reqIdx = msg.requestIndex === 1 ? 1 : 0;
        const req = msg.requesterUid
          ? validList.find((r) => r.requesterUid === msg.requesterUid)
          : (validList[reqIdx] ?? null);
        if (!req) {
          broadcastRelayState(room, nowMs);
          return;
        }
        const reqMember = relay.members.find(
          (m) => m.team === p.team && m.slot === req.requesterSlot
        );
        if (!reqMember || !reqMember.alive) {
          relay.pendingTagRequestsByTeam[p.team] = validList.filter(
            (r) => r.requesterUid !== req.requesterUid
          );
          relay.pendingTagByTeam[p.team] = relay.pendingTagRequestsByTeam[p.team][0] ?? null;
          broadcastRelayState(room, nowMs);
          return;
        }
        room.lastActivityAtMs = nowMs;
        performRelaySwap(room, p.team, req.requesterSlot, 'tag_v', nowMs);
        return;
      }

      if (msg.type === 'relay_tag_decline') {
        const room =
          client.activeRoom ?? (client.roomCode ? rooms.get(client.roomCode) : undefined);
        if (
          !room ||
          room.phase !== 'ACTIVE' ||
          !room.relayState ||
          room.mode !== 'RANKED_1V1_TEAM_RELAY'
        ) {
          return;
        }
        const p = client.activeParticipant ?? getParticipantByUid(room, client.uid);
        if (!p) return;
        const relay = room.relayState;
        const activeSlot = getActiveRelaySlot(relay, p.team);
        if (p.slot !== activeSlot) return;
        relay.pendingTagRequestsByTeam ??= { 1: [], 2: [] };
        const curList = relay.pendingTagRequestsByTeam[p.team];
        if (curList.length === 0 && !relay.pendingTagByTeam[p.team]) return;
        room.lastActivityAtMs = nowMs;
        if (msg.requesterUid) {
          relay.pendingTagRequestsByTeam[p.team] = curList.filter(
            (r) => r.requesterUid !== msg.requesterUid
          );
        } else if (msg.requestIndex === 0 || msg.requestIndex === 1) {
          const next = [...curList];
          next.splice(msg.requestIndex, 1);
          relay.pendingTagRequestsByTeam[p.team] = next;
        } else {
          relay.pendingTagRequestsByTeam[p.team] = [];
        }
        relay.pendingTagByTeam[p.team] = relay.pendingTagRequestsByTeam[p.team][0] ?? null;
        if (relay.pendingTagRequestsByTeam[p.team].length === 0 && room.relayBotAcceptAtMs) {
          room.relayBotAcceptAtMs[p.team] = 0;
        }
        broadcastRelayState(room, nowMs);
        return;
      }

      if (msg.type === 'relay_solo_switch') {
        const room =
          client.activeRoom ?? (client.roomCode ? rooms.get(client.roomCode) : undefined);
        if (!room || room.phase !== 'ACTIVE' || room.mode !== 'RANKED_1V1') return;
        const p = client.activeParticipant ?? getParticipantByUid(room, client.uid);
        if (!p) return;
        const benchIdx = msg.benchIndex;
        if (benchIdx !== 0 && benchIdx !== 1 && benchIdx !== 2) return;
        room.lastActivityAtMs = nowMs;

        if (room.relayState) {
          const targetSlot = ((p.team === 1 ? 1 : 4) + benchIdx) as MatchSlot;
          const targetMember = room.relayState.members.find(
            (m) => m.team === p.team && m.slot === targetSlot
          );
          if (!targetMember || !targetMember.alive) return;
          performRelaySwap(room, p.team, targetSlot, 'tag_v', nowMs);
        }

        broadcastToRoom(
          room,
          {
            type: 'relay_solo_switch',
            uid: p.uid,
            team: p.team,
            benchIndex: benchIdx,
          },
          false,
          p.uid
        );
        return;
      }

      if (msg.type === 'match_report_complete' && client.roomCode) {
        const room = rooms.get(client.roomCode);
        if (!room || room.phase !== 'ACTIVE') return;
        const p = getParticipantByUid(room, client.uid);
        if (!p) return;

        room.lastActivityAtMs = nowMs;
        // P0-1: Treat client `match_report_complete` strictly as a hint.
        // NEVER overwrite server-authoritative `damageDealt` with client-reported `p1Damage`,
        // and NEVER conclude a match unless server HP / objective / timer proves victory.
        const claimedSlot = Number(msg.winnerSlot) || 0;
        const claimedTeam: 1 | 2 = claimedSlot === 1 ? p.team : p.team === 1 ? 2 : 1;
        room.reportedWinnerByTeam ??= {};
        room.reportedWinnerByTeam[p.team] = claimedTeam;

        const verdict = evaluateMatchReportHint({
          room,
          reporterUid: p.uid,
          reporterTeam: p.team,
          reporterServerDamage: p.actor.damageDealt,
          claimedWinnerSlot: claimedSlot,
          claimedP1Damage: Number(msg.p1Damage) || 0,
          nowMs,
        });
        if (verdict.shouldConclude && verdict.winningTeam !== null) {
          void concludeRoomMatch(room, verdict.winningTeam);
        } else if (
          !room.mobaSim &&
          room.reportedWinnerByTeam[1] !== undefined &&
          room.reportedWinnerByTeam[1] === room.reportedWinnerByTeam[2]
        ) {
          // Both opposing human teams independently reported the exact same winner -> conclude cleanly without hanging
          void concludeRoomMatch(room, room.reportedWinnerByTeam[1]);
        }
        return;
      }

      if (rawType === 'voice_state') {
        const requestedCode =
          typeof rawObj.roomCode === 'string' ? rawObj.roomCode : undefined;
        const inCall = Boolean(rawObj.inCall);
        const muted = inCall ? Boolean(rawObj.muted) : true;
        const speaking = inCall && !muted ? Boolean(rawObj.speaking) : false;

        const ctx = resolveVoiceRoomForUser(client.uid, client, requestedCode);
        if (!ctx) {
          cleanupUserVoiceState(client.uid, null);
          return;
        }

        const prev = voiceStateByUid.get(client.uid);
        if (
          prev &&
          prev.inCall &&
          (prev.roomCode !== ctx.room.roomCode || prev.team !== ctx.voiceTeam)
        ) {
          const prevRoom =
            prev.roomCode === ctx.room.roomCode ? ctx.room : rooms.get(prev.roomCode);
          if (prevRoom && prevRoom.phase !== 'FINISHED') {
            broadcastVoicePeerUpdateToChannel(
              prevRoom,
              prev.team,
              {
                uid: client.uid,
                username: ctx.self.profile.username,
                team: prev.team,
                inCall: false,
                muted: true,
                speaking: false,
              },
              client.uid
            );
          }
        }

        const entry: UserVoiceRuntimeState = prev ?? {
          roomCode: ctx.room.roomCode,
          team: ctx.voiceTeam,
          inCall,
          muted,
          speaking,
          signalCountWindow: 0,
          signalWindowResetAt: nowMs + VOICE_SIGNAL_WINDOW_MS,
        };
        entry.roomCode = ctx.room.roomCode;
        entry.team = ctx.voiceTeam;
        entry.inCall = inCall;
        entry.muted = muted;
        entry.speaking = speaking;
        voiceStateByUid.set(client.uid, entry);

        sendVoiceRoomPeersToParticipant(
          ctx.room,
          ctx.self,
          ctx.voiceTeam,
          ctx.channelHumans
        );
        broadcastVoicePeerUpdateToChannel(
          ctx.room,
          ctx.voiceTeam,
          buildVoicePeerSummary(ctx.self, ctx.room.roomCode, ctx.voiceTeam),
          client.uid
        );
        return;
      }

      if (rawType === 'voice_signal') {
        const signalType = rawObj.signalType;
        if (signalType !== 'offer' && signalType !== 'answer' && signalType !== 'ice') {
          return;
        }
        const targetUid =
          typeof rawObj.targetUid === 'string' ? rawObj.targetUid.trim() : '';
        if (!targetUid || targetUid.length > 96 || targetUid === client.uid) {
          return;
        }

        const requestedCode =
          typeof rawObj.roomCode === 'string' ? rawObj.roomCode : undefined;
        const ctx = resolveVoiceRoomForUser(client.uid, client, requestedCode);
        if (!ctx) return;

        let vState = voiceStateByUid.get(client.uid);
        if (!vState) {
          vState = {
            roomCode: ctx.room.roomCode,
            team: ctx.voiceTeam,
            inCall: false,
            muted: true,
            speaking: false,
            signalCountWindow: 0,
            signalWindowResetAt: nowMs + VOICE_SIGNAL_WINDOW_MS,
          };
          voiceStateByUid.set(client.uid, vState);
        }
        if (nowMs >= vState.signalWindowResetAt) {
          vState.signalCountWindow = 0;
          vState.signalWindowResetAt = nowMs + VOICE_SIGNAL_WINDOW_MS;
        }
        if (vState.signalCountWindow >= VOICE_SIGNAL_MAX_PER_WINDOW) {
          return;
        }
        vState.signalCountWindow += 1;

        let targetPart: RoomParticipant | undefined;
        for (let i = 0; i < ctx.channelHumans.length; i++) {
          if (ctx.channelHumans[i].uid === targetUid) {
            targetPart = ctx.channelHumans[i];
            break;
          }
        }
        if (!targetPart || targetPart.isBot) return;

        if (signalType === 'offer' || signalType === 'answer') {
          if (
            typeof rawObj.sdp !== 'string' ||
            rawObj.sdp.length === 0 ||
            rawObj.sdp.length > MAX_VOICE_SDP_CHARS
          ) {
            return;
          }
        } else if (
          rawObj.sdp !== undefined &&
          (typeof rawObj.sdp !== 'string' || rawObj.sdp.length > MAX_VOICE_SDP_CHARS)
        ) {
          return;
        }

        if (signalType === 'ice' && (rawObj.candidate === undefined || rawObj.candidate === null)) {
          return;
        }
        if (rawObj.candidate !== undefined) {
          let candidateJsonLen = 0;
          try {
            candidateJsonLen = JSON.stringify(rawObj.candidate).length;
          } catch {
            return;
          }
          if (candidateJsonLen > MAX_VOICE_CANDIDATE_CHARS) return;
        }

        const signalPkt: Extract<ServerWsPacket, { type: 'voice_signal' }> = {
          type: 'voice_signal',
          roomCode: ctx.room.roomCode,
          fromUid: client.uid,
          fromUsername: ctx.self.profile.username,
          signalType,
          ...(typeof rawObj.sdp === 'string' ? { sdp: rawObj.sdp } : {}),
          ...(rawObj.candidate !== undefined ? { candidate: rawObj.candidate } : {}),
        };
        sendEncodedToParticipant(targetPart, JSON.stringify(signalPkt), false);
        return;
      }
  }

  // Cold-path JSON parser & dispatcher separated out of `onWsMessage` so V8 TurboFan keeps the 95% Buffer hot path free of try/catch!
  function handleSlowWsMessage(
    client: ConnectedClient,
    ws: WebSocket,
    raw: unknown,
    nowMs: number,
    alreadyCountedBuffer: boolean
  ): void {
    let rawObj: Record<string, unknown>;
    try {
      let rawText: string;
      if (Buffer.isBuffer(raw)) {
        if (!alreadyCountedBuffer) {
          if (raw.length > MAX_WS_PAYLOAD_BYTES) return;
          hubTelemetry.inboundPackets += 1;
          hubTelemetry.inboundBytes += raw.length;
        }
        rawText = raw.toString('utf8');
      } else if (Array.isArray(raw)) {
        const buf = Buffer.concat(raw as Buffer[]);
        if (buf.length > MAX_WS_PAYLOAD_BYTES) return;
        hubTelemetry.inboundPackets += 1;
        hubTelemetry.inboundBytes += buf.length;
        rawText = buf.toString('utf8');
      } else if (raw instanceof ArrayBuffer) {
        if (raw.byteLength > MAX_WS_PAYLOAD_BYTES) return;
        hubTelemetry.inboundPackets += 1;
        hubTelemetry.inboundBytes += raw.byteLength;
        rawText = Buffer.from(raw).toString('utf8');
      } else {
        rawText = String(raw);
        if (rawText.length > MAX_WS_PAYLOAD_BYTES) return;
        hubTelemetry.inboundPackets += 1;
        hubTelemetry.inboundBytes += rawText.length;
      }
      const parsed: unknown = JSON.parse(rawText);
      if (!parsed || typeof parsed !== 'object') return;
      rawObj = parsed as Record<string, unknown>;
    } catch {
      return;
    }

    const rawType = rawObj.type;
    if (worker && rawType !== 'ws_ping') {
      if (rawType === 'region_enter' && !client.uid) {
        if (!worker.claim(rawObj.ticket, client)) ws.close(1008);
        return;
      }
      if (!client.uid || !client.activeRoom || client.activeRoom.phase !== 'ACTIVE' ||
          typeof rawType !== 'string' || !(rawType === 'combat_input' || rawType.startsWith('moba_'))) return;
    }
    if (rawType === 'region_rtt' && client.uid && nodes.length) {
      const rtt: Record<string,number> = {};
      for (const key of ['home', ...Object.keys(probeNodes)]) {
        const ms = (rawObj.rtt as Record<string,unknown>)?.[key];
        if (typeof ms === 'number' && ms >= 1 && ms <= 999) rtt[key] = Math.round(ms);
      }
      client.regionPing = {at:nowMs,rtt};
      return;
    }
    if (client.activeRoom?.regionLink) {
      if (rawType === 'region_retry' && rawObj.roomCode === client.roomCode && client.uid &&
          client.activeParticipant?.client === client && nowMs >= (client.regionRetryAt ?? 0)) {
        client.regionRetryAt = nowMs + 1000;
        client.activeRoom.regionLink.rejoin(client.uid);
      }
      if (rawType !== 'ws_ping' && rawType !== 'auth' && rawType !== 'moba_net_caps' &&
          rawType !== 'voice_signal' && rawType !== 'voice_state') return;
    }
    if (rawType === 'combat_input') {
      handleCombatInputPacket(
        client,
        rawObj as unknown as Extract<ClientWsPacket, { type: 'combat_input' }>,
        nowMs
      );
      return;
    }
    if (rawType === 'ws_ping') {
      const t =
        typeof rawObj.t === 'number' && Number.isFinite(rawObj.t) ? rawObj.t : nowMs;
      if (isSocketReceptiveFast(ws, VOLATILE_MAX_BUFFERED)) {
        const pongText = `{"type":"ws_pong","t":${t}}`;
        writePreFramedToSocket(
          ws,
          encodeWsTextFrame(pongText, true),
          pongText,
          VOLATILE_MAX_BUFFERED
        );
      }
      return;
    }
    if (typeof rawType === 'string' && rawType.length > 0 && rawType.length <= 64) {
      // A throwing handler must never abort the socket loop or leave the packet half-processed
      // silently: log with the packet type and drop only this packet.
      try {
        handleControlWsPacket(client, ws, rawType, rawObj, nowMs);
      } catch (err) {
        console.error(`[ws] handler for "${rawType}" threw (uid=${client.uid ?? 'anon'}):`, err);
      }
    }
  }

  wss.on('connection', (ws, req) => {
    if (worker && req.headers.authorization === 'Bearer ' + worker.key) {
      if (mobaMetrics.reducedRate || worker.occupancy >= worker.capacity) {
        ws.close(1013);
        return;
      }
      worker.accept(ws, {
        start(room) {
          room.tickOffset = ++roomTickSeq;
          registerRoom(room);
          launchRoomMatch(room, true);
        },
        bind(room, uid, c, reconnect) {
          const p = room.participantByUid.get(uid)!;
          const old = p.client;
          bindClientUid(c, uid);
          c.roomCode = room.roomCode;
          c.mobaDelta = c.mobaDeltaV2 = c.mobaNeedsFull = true;
          p.client = c;
          p.disconnectedAtMs = null;
          if (old && old !== c) old.ws.close(1000);
          if (reconnect && room.mobaSim) {
            c.activeRoom = room;
            c.activeParticipant = p;
            room.mobaSim.setHeroConnected(uid, true, Date.now());
            sendPacket(c.ws, buildMatchStartPacketForTeam(room, p.team));
            sendPacket(c.ws, room.mobaSim.buildTeamSnapshot(p.team, true, Date.now()));
          }
        },
        release(room) {
          if (rooms.get(room.roomCode) === room) deleteRoom(room.roomCode);
        },
      });
      return;
    }
    if (clients.size >= MAX_CONCURRENT_SOCKETS) {
      try {
        ws.close(1013, 'Server busy — please retry shortly');
      } catch {
        ws.terminate();
      }
      return;
    }

    // Eliminate 40ms TCP Nagle delay so every single WebSocket frame flushes instantaneously on the wire
    const reqSock = req?.socket as
      | {
          setNoDelay?: (noDelay?: boolean) => void;
          setKeepAlive?: (enable?: boolean, initialDelay?: number) => void;
        }
      | undefined;
    reqSock?.setNoDelay?.(true);
    reqSock?.setKeepAlive?.(true, 15_000);
    const wsSock = (ws as WsWithInternals)._socket;
    wsSock?.setNoDelay?.(true);
    wsSock?.setKeepAlive?.(true, 15_000);

    const connectedAtMs = Date.now();
    const client: ConnectedClient = {
      ws,
      uid: null,
      roomCode: null,
      activeRoom: null,
      activeParticipant: null,
      queuedMode: null,
      queuedAtMs: 0,
      fighterId: 'luffy',
      squadIds: ['luffy', 'zoro', 'sanji'],
      skinId: 'skin_default',
      isAlive: true,
      connectedAtMs,
      rateTokens: SOCKET_RATE_LIMIT_PER_SEC,
      lastRateRefillMs: connectedAtMs,
    };
    clients.add(client);

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('error', () => {
      // Prevent ECONNRESET / mobile tunnel socket drops from throwing uncaught errors
    });

    // Ultra-lean try/catch-free TurboFan hot path (~95% pure-movement combat_input + ws_ping)
    ws.on('message', function onWsMessage(raw) {
      const nowMs = Date.now();
      client.isAlive = true;

      const elapsedMs = nowMs - client.lastRateRefillMs;
      if (elapsedMs > 0) {
        const nextTokens = client.rateTokens + elapsedMs * (SOCKET_RATE_LIMIT_PER_SEC / 1000);
        client.rateTokens =
          nextTokens > SOCKET_RATE_LIMIT_PER_SEC ? SOCKET_RATE_LIMIT_PER_SEC : nextTokens;
        client.lastRateRefillMs = nowMs;
      }
      if (client.rateTokens < 1) return;
      client.rateTokens -= 1;

      if (Buffer.isBuffer(raw)) {
        const rawLen = raw.length;
        if (rawLen > MAX_WS_PAYLOAD_BYTES) return;
        hubTelemetry.inboundPackets += 1;
        hubTelemetry.inboundBytes += rawLen;

        // Fast-path A: Zero-`JSON.parse`, zero-allocation ASCII Buffer parser for pure-movement `combat_input`
        if (rawLen >= 30 && rawLen < 240 && raw[9] === 0x63 && raw[10] === 0x6f) {
          if (tryFastParseCombatMovement(raw)) {
            let actRoom = client.activeRoom;
            let actPart = client.activeParticipant;
            if (!actRoom || actRoom.phase !== 'ACTIVE' || !actPart) {
              if (!client.uid || !client.roomCode) return;
              actRoom = rooms.get(client.roomCode) ?? null;
              if (!actRoom || actRoom.phase !== 'ACTIVE') return;
              actPart = getParticipantByUid(actRoom, client.uid) ?? null;
              if (!actPart) return;
              client.activeRoom = actRoom;
              client.activeParticipant = actPart;
            }
            if (actRoom.regionLink) return;
            relayPureMovementUpdate(
              actRoom,
              actPart,
              FAST_COMBAT_SCRATCH.x,
              FAST_COMBAT_SCRATCH.y,
              FAST_COMBAT_SCRATCH.z,
              FAST_COMBAT_SCRATCH.facingYaw,
              FAST_COMBAT_SCRATCH.state,
              Math.trunc(FAST_COMBAT_SCRATCH.formIndex),
              FAST_COMBAT_SCRATCH.skillEnergy,
              FAST_COMBAT_SCRATCH.rage,
              nowMs
            );
            return;
          }
        }

        // Fast-path B: Zero-string-allocation RFC 6455 responder for `{"type":"ws_ping","t":<num>}`
        if (rawLen >= 24 && rawLen <= 48 && raw[9] === 0x77 && raw[10] === 0x73) {
          const fastPong = tryBuildFastWsPongFrame(raw);
          if (fastPong) {
            if (isSocketReceptiveFast(ws, VOLATILE_MAX_BUFFERED)) {
              writePreFramedToSocket(ws, fastPong, '', VOLATILE_MAX_BUFFERED);
            }
            return;
          }
        }

        handleSlowWsMessage(client, ws, raw, nowMs, true);
        return;
      }

      handleSlowWsMessage(client, ws, raw, nowMs, false);
    });

    ws.on('close', () => {
      const closedUid = client.uid;
      const closedRoom = client.roomCode ? rooms.get(client.roomCode) : undefined;
      dequeueClient(client);
      unbindClientUid(client);
      clients.delete(client);
      const remainingOpen = closedUid ? pickOpenClientForUid(closedUid) : null;
      if (closedUid && !remainingOpen) {
        cleanupUserVoiceState(closedUid, closedRoom ?? null);
      }
      if (client.roomCode) {
        const room = closedRoom ?? rooms.get(client.roomCode);
        if (room) {
          if (room.phase === 'WAITING_PRIVATE') {
            if (!remainingOpen) {
              removeClientFromWaitingRoom(client);
            }
          } else {
            const p = closedUid ? getParticipantByUid(room, closedUid) : undefined;
            if (p && p.client === client) {
              p.client = remainingOpen;
              if (!p.client) {
                const dcAtMs = Date.now();
                p.disconnectedAtMs = dcAtMs;
                if (room.mobaSim && closedUid) {
                  room.mobaSim.setHeroConnected(closedUid, false, dcAtMs);
                }
              }
            }
          }
        }
      }
      schedulePresenceBroadcast();
    });
  });

  return wss;
}
