import { RANKED_TIERS, RANK_STAR_MILESTONES, RP_PER_STAR, getRankFromRp } from './rankedLadder';

/**
 * The chests of the ranked ladder. Star chests open once, for the best rank an account ever had. The month chest comes
 * every month, for the best rank of that month, to everybody who played a ranked match in it.
 */
export interface RankChestRecord {
  /** Best points in any ranked mode, ever. */
  peak: number;
  /** The month of the last ranked match, "2026-12" in Vietnam time, and the best points in it. */
  month: string;
  best: number;
  /** Months that ended and were not collected yet. */
  due: { month: string; rp: number }[];
  /** Star chests already opened. */
  claimed: string[];
}

export const rankMonth = (nowMs: number) => new Date(nowMs + 7 * 3_600_000).toISOString().slice(0, 7);
/** When the month of `nowMs` ends, in Vietnam time. */
export function rankMonthEnd(nowMs: number): number {
  const d = new Date(nowMs + 7 * 3_600_000);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) - 7 * 3_600_000;
}

/** The record as it stands now. `rp` is the best of the account's ranked modes. */
export function rankChests(record: RankChestRecord | undefined, rp: number, nowMs: number): RankChestRecord {
  const month = rankMonth(nowMs);
  const ended = record?.month && record.month < month ? [{ month: record.month, rp: record.best }] : [];
  return {
    peak: Math.max(record?.peak ?? 0, rp),
    month,
    best: record?.month === month ? record.best : 0,
    due: [...(record?.due ?? []), ...ended],
    claimed: record?.claimed ?? [],
  };
}

/** After a ranked match that left the account at `rp`. */
export function rankMatchPlayed(record: RankChestRecord | undefined, rp: number, nowMs: number): RankChestRecord {
  const now = rankChests(record, rp, nowMs);
  return { ...now, best: Math.max(now.best, rp) };
}

export const starsOf = (rp: number) => Math.floor(rp / RP_PER_STAR);
export const monthChest = (rp: number) => RANKED_TIERS[getRankFromRp(rp).tierIndex] ?? RANKED_TIERS[0];
export const openStarChests = (state: RankChestRecord) =>
  RANK_STAR_MILESTONES.filter((m) => starsOf(state.peak) >= m.starsRequired && !state.claimed.includes(m.id));

/** Everything that can be collected now. */
export function rankChestsReady(state: RankChestRecord): { count: number; gold: number; diamonds: number } {
  const rewards = [
    ...openStarChests(state).map((m) => ({ gold: m.rewardGold, diamonds: m.rewardDiamonds })),
    ...state.due.map((d) => ({ gold: monthChest(d.rp).seasonRewardGold, diamonds: monthChest(d.rp).seasonRewardDiamonds })),
  ];
  return {
    count: rewards.length,
    gold: rewards.reduce((n, r) => n + r.gold, 0),
    diamonds: rewards.reduce((n, r) => n + r.diamonds, 0),
  };
}
