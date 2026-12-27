import { RP_PER_STAR, getRankFromRp, type ResolvedRankInfo } from '../../../shared/rankedLadder';

/** One change of the rank on screen; they play one after the other. `rank` is what stands there while it plays. */
export type RankBeat = { kind: 'star+' | 'star-' | 'rank+' | 'rank-'; rank: ResolvedRankInfo; slot: number };

export const BEAT_MS: Record<RankBeat['kind'], number> = { 'star+': 980, 'star-': 1100, 'rank+': 1750, 'rank-': 1500 };
export const ENTER_MS = 750;
const HOLD_MS = 1250;
/** A match moves one star, a season's reset many: the film shows the first few. */
const MOST_BEATS = 8;

/** Star by star from the old rank to the new one. */
export function rankBeats(before: ResolvedRankInfo, now: ResolvedRankInfo): RankBeat[] {
  const beats: RankBeat[] = [];
  const at = (stars: number) => getRankFromRp(stars * RP_PER_STAR);
  let cur = at(before.totalStars);
  while (cur.totalStars < now.totalStars && beats.length < MOST_BEATS) {
    const next = at(cur.totalStars + 1);
    beats.push({ kind: 'star+', rank: cur, slot: cur.isMax ? 0 : cur.stars });
    if (next.look !== cur.look) beats.push({ kind: 'rank+', rank: next, slot: 0 });
    cur = next;
  }
  while (cur.totalStars > now.totalStars && beats.length < MOST_BEATS) {
    const next = at(cur.totalStars - 1);
    if (next.look !== cur.look) beats.push({ kind: 'rank-', rank: next, slot: 0 });
    beats.push({ kind: 'star-', rank: next, slot: next.isMax ? 0 : next.stars });
    cur = next;
  }
  return beats;
}

export const rankSceneMs = (newRp: number, delta: number): number =>
  Math.max(3000, ENTER_MS + HOLD_MS + rankBeats(getRankFromRp(newRp - delta), getRankFromRp(newRp)).reduce((ms, b) => ms + BEAT_MS[b.kind], 0));
