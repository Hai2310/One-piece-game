/**
 * PvE balance for the 5v5 map: how hard hits land on jungle monsters and how camps toughen over the match.
 * Target solo clear times (with a jungle tool) live in src/server/monsterBalance.test.ts.
 */

/** Gear (item attack, flat skill damage, burn) is worth one full swing per this many ms on the same monster. */
const SWING_MS = 480;
const MIN_GEAR_SHARE = 0.08;

/**
 * Skills that land many small hits used to add full item attack to every one of them, so a
 * 6-hit chain counted as six swings. The first hit still gets everything; hits that follow
 * right behind it only get the part of a swing that has passed since.
 */
export function gearShare(msSinceLastHit: number): number {
  return Math.max(MIN_GEAR_SHARE, Math.min(1, msSinceLastHit / SWING_MS));
}

export type MonsterClass = 'camp' | 'buff' | 'epic';

export function monsterClass(kind: string): MonsterClass {
  if (kind === 'kraken' || kind === 'sea_king') return 'epic';
  return kind === 'red_buff' || kind === 'blue_buff' ? 'buff' : 'camp';
}

/** Share of a hero's damage that gets through a monster's hide. */
const HIDE: Record<MonsterClass, number> = { camp: 0.5, buff: 0.6, epic: 0.38 };

export function monsterHide(kind: string): number {
  return HIDE[monsterClass(kind)];
}

/** Camps and buffs respawn tougher as the match goes on. Epics have their own 12-minute evolution. */
export function campGrowth(kind: string, elapsedSec: number): { hp: number; atk: number } {
  if (monsterClass(kind) === 'epic') return { hp: 1, atk: 1 };
  const minutes = Math.max(0, Math.min(18, elapsedSec / 60));
  return { hp: 1 + minutes * 0.11, atk: 1 + minutes * 0.05 };
}
