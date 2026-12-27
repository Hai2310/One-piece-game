/** What the two player boards send to the browser. No e-mail, no account id: `playerId` is the short public id. */
import type { FighterId } from './economyCatalog.ts';
import type { RankedQueueMode } from './rankedLadder.ts';

/** The rank board has TOP_RANK_SIZE rows (rankedLadder.ts); a hero's mastery board has this many. */
export const MASTERY_BOARD_SIZE = 50;

interface BoardRow {
  /** 1..50 */
  place: number;
  /** "#1A2B3C4D", accepted by the player search and the profile page */
  playerId: string;
  username: string;
  showcaseFighterId: FighterId;
}

export interface RankBoardRow extends BoardRow {
  /** Best rank of the player over the four ranked queues, in ladder RP (see getRankFromRp) */
  rp: number;
  /** The queue it was reached in */
  mode: RankedQueueMode;
  rankedWins: number;
}

export interface RankBoard {
  updatedAt: string;
  /** Stars in total a player needs to enter */
  minStars: number;
  rows: RankBoardRow[];
}

export interface MasteryBoardRow extends BoardRow {
  /** See getHeroMasteryState */
  points: number;
  matches: number;
  wins: number;
}

export interface MasteryBoard {
  updatedAt: string;
  heroId: FighterId;
  rows: MasteryBoardRow[];
}

/** Place of a player among the first 50 of the rank board. */
export interface TopRankPlace {
  place: number;
  mode: RankedQueueMode;
}

/** What others see of a player's rank. The server adds it to every PlayerPublicSummary of a human player. */
export interface PublicRankFields {
  rankedRp: Record<RankedQueueMode, number>;
  topRank: TopRankPlace | null;
}

/** First 8 characters of the account id after its prefix, with a "#". */
export function boardPlayerId(uid: string): string {
  const tail = (uid || '')
    .replace(/^(pir_|cap_|usr_)/i, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();
  return `#${tail.slice(0, 8)}`;
}
