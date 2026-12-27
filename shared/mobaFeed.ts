/**
 * What floats over the 5v5 map for one player only: the real damage of that player's own hits and the
 * gold that player earned. The simulation writes the lines, so an online match and an offline bot match
 * show exactly the same numbers.
 */
export const HIT = {
  crit: 1,
  skill: 2,
  ult: 4,
  /** This hit finished the target. */
  kill: 8,
  /** The target's shield ran out on this hit. */
  shieldBreak: 16,
  /** A shield took all of it. */
  shielded: 32,
  /** Summoner spells: Trừng Trị / Tê Liệt and Bộc Phá. */
  spell: 64,
  burn: 128,
} as const;

export type MobaFeedTarget = 'hero' | 'minion' | 'tower' | 'monster';

/** Why gold came in. Passive income, sales and refunds never make a line. */
export type MobaGoldReason = 'minion' | 'share' | 'camp' | 'boss' | 'hero' | 'assist' | 'tower' | 'nexus';

export interface MobaFeedHit {
  on: MobaFeedTarget;
  id: string;
  x: number;
  z: number;
  dmg: number;
  /** Sum of `HIT` values. */
  f: number;
}

export interface MobaFeedGold {
  gold: number;
  why: MobaGoldReason;
  x: number;
  z: number;
}

export type MobaFeedLine = MobaFeedHit | MobaFeedGold;

export const isGoldLine = (line: MobaFeedLine): line is MobaFeedGold => 'gold' in line;

/** Nobody reads the lines of a player who left; more than this is never kept. */
export const FEED_LIMIT = 48;
