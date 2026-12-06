import type { FighterId } from './economyCatalog.ts';
import type { BountyRankTier } from './combatConstants.ts';

export type OnlineQueueMode =
  | 'RANKED_1V1'
  | 'RANKED_TAG_3V3'
  | 'COOP_BOSS_RAID'
  | 'TREASURE_RUSH_2V2';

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
  isVip: boolean;
  isBot?: boolean;
}

export interface CombatActorNetState {
  uid: string;
  slot: 1 | 2 | 3 | 4;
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

// ==================== CLIENT -> SERVER PACKETS ====================

export type ClientWsPacket =
  | {
      type: 'auth';
      token: string;
    }
  | {
      type: 'ping';
      clientTime: number;
    }
  | {
      type: 'queue_join';
      mode: OnlineQueueMode;
      fighterId: FighterId;
      squadIds: [FighterId, FighterId, FighterId];
      skinId: string;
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
      type: 'draft_select';
      fighterId: FighterId;
      squadIds?: [FighterId, FighterId, FighterId];
      skinId?: string;
      stageId?: string;
      locked: boolean;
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
        damage: number;
        comboCount: number;
        moveName: string;
      };
      reviveTargetUid?: string;
    }
  | {
      type: 'match_report_complete';
      winnerSlot: 1 | 2;
      p1Damage: number;
      p1MaxCombo: number;
      durationSec: number;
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
  passXpEarned: number;
  bountyDelta: number;
  newBountyElo: number;
  newRankTier: BountyRankTier;
  rankedRpDelta?: number;
  newRankedRp?: number;
  canDoubleGoldViaAd: boolean;
}

export type ServerWsPacket =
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
      type: 'queue_status';
      mode: OnlineQueueMode;
      elapsedSec: number;
      estimatedBotBackfillSec: number;
    }
  | {
      type: 'private_room_ready';
      roomCode: string;
      mode: OnlineQueueMode;
      host: PlayerPublicSummary;
    }
  | {
      type: 'draft_state';
      roomCode: string;
      mode: OnlineQueueMode;
      secondsRemaining: number;
      stageId: string;
      players: Array<{
        slot: number;
        team: 1 | 2;
        profile: PlayerPublicSummary;
        fighterId: FighterId;
        squadIds: [FighterId, FighterId, FighterId];
        skinId: string;
        locked: boolean;
      }>;
    }
  | {
      type: 'match_start';
      roomCode: string;
      mode: OnlineQueueMode;
      stageId: string;
      isBotMatch: boolean;
      players: Array<{
        slot: number;
        team: 1 | 2;
        profile: PlayerPublicSummary;
        fighterId: FighterId;
        squadIds: [FighterId, FighterId, FighterId];
        skinId: string;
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
    }
  | {
      type: 'match_settled';
      settlement: MatchSettlementPayload;
    }
  | {
      type: 'error_notice';
      message: string;
    };
